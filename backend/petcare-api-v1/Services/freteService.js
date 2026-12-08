const geocodingService = require('./geocodingService');
const rotasService = require('./rotasService');
const { consultar, erroDeNegocio } = require('../utils/transacao');
const { coordenadasValidas } = require('../utils/coordenadas');
const { distanciaLinhaRetaKm } = require('../utils/distanciaLinhaReta');
const { registrarErroInterno } = require('../utils/erroInterno');
const { normalizarTexto } = require('../utils/texto');

/*
 * Frete da entrega e da busca e entrega de pets: taxa fixa + km da rota de carro × valor por km,
 * até a distância máxima da loja. O ponto de entrega é achado aqui, a partir do endereço que a
 * loja vai receber; o cliente só informa o ponto quando o mapa não acha a rua.
 */
const CAMPOS_ENDERECO = { logradouro: 150, numero: 20, bairro: 100, cidade: 100 };
const DISTANCIA_MAXIMA_DO_BAIRRO_KM = 5;

const texto = (valor) => (['string', 'number'].includes(typeof valor) ? String(valor).trim() : '');
const formatarKm = (valor) => Number(valor).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/** Endereço de entrega validado e sem espaços sobrando; incompleto é recusado com 400. */
function lerEnderecoEntrega(dados) {
    const endereco = { cep: texto(dados?.cep).replace(/\D/g, ''), uf: texto(dados?.uf).toUpperCase(), complemento: texto(dados?.complemento) };
    if (!/^\d{8}$/.test(endereco.cep)) throw erroDeNegocio(400, 'Informe um CEP de entrega válido.');
    for (const [campo, limite] of Object.entries(CAMPOS_ENDERECO)) {
        endereco[campo] = texto(dados?.[campo]);
        if (!endereco[campo] || endereco[campo].length > limite) {
            throw erroDeNegocio(400, 'Informe o endereço de entrega completo: rua, número, bairro, cidade e UF.');
        }
    }
    if (!/^[A-Z]{2}$/.test(endereco.uf) || endereco.complemento.length > 100) {
        throw erroDeNegocio(400, 'Confira a UF e o complemento do endereço de entrega.');
    }
    return endereco;
}

/** O ponto informado pelo cliente precisa ficar na cidade do endereço (ou perto do bairro, se ele foi achado). */
async function conferirPonto(ponto, endereco, bairro) {
    if (bairro) {
        if (distanciaLinhaRetaKm(ponto, bairro) <= DISTANCIA_MAXIMA_DO_BAIRRO_KM) return;
        throw erroDeNegocio(400, 'Sua localização atual fica longe do bairro da entrega. Use esta opção só quando estiver no endereço.');
    }

    let local;
    try {
        local = await geocodingService.buscarCidadePorCoordenadas(ponto.latitude, ponto.longitude);
    } catch (erro) {
        // Mapa fora do ar: sem como conferir, vale o ponto do cliente (a loja vê o endereço no pedido).
        registrarErroInterno('freteService.conferirPonto', erro);
        return;
    }
    if (!local || local.uf !== endereco.uf || normalizarTexto(local.cidade) !== normalizarTexto(endereco.cidade)) {
        throw erroDeNegocio(400, 'Sua localização atual não fica na cidade da entrega. Use esta opção só quando estiver no endereço.');
    }
}

/**
 * Ponto da entrega: { latitude, longitude, precisao: "numero" | "rua" | "bairro" | "confirmado" }.
 * Com a rua achada no mapa, o ponto do cliente é ignorado. Sem rua nem bairro, 422: o site pede
 * a localização atual do cliente.
 */
async function localizarEntrega(endereco, pontoConfirmado) {
    const achado = await geocodingService.localizarEndereco(endereco);
    if (achado && achado.precisao !== 'bairro') return achado;

    if (pontoConfirmado !== undefined && pontoConfirmado !== null) {
        const coordenadas = coordenadasValidas(pontoConfirmado.latitude ?? undefined, pontoConfirmado.longitude ?? undefined);
        if (!coordenadas) throw erroDeNegocio(400, 'Localização inválida.');
        const ponto = { latitude: coordenadas.lat, longitude: coordenadas.lng };
        await conferirPonto(ponto, endereco, achado);
        return { ...ponto, precisao: 'confirmado' };
    }

    if (achado) return achado;
    throw erroDeNegocio(422, 'Não achamos este endereço no mapa. Confira a rua e a cidade ou, se você estiver no local da entrega, use sua localização atual.');
}

/** Frete para um endereço já lido por lerEnderecoEntrega. Consulta serviços externos: não chamar dentro de transação. */
async function calcularFrete({ lojaId, endereco, pontoConfirmado }) {
    if (!Number.isInteger(Number(lojaId))) throw erroDeNegocio(400, 'Loja inválida.');

    const [loja] = await consultar('SELECT * FROM lojas WHERE id = ? AND ativo = 1', [lojaId]);
    if (!loja) throw erroDeNegocio(404, 'Loja indisponível.');
    if (!loja.entrega_ativa || loja.latitude == null || loja.longitude == null) {
        throw erroDeNegocio(400, 'Esta loja não possui entrega disponível.');
    }

    const origem = { latitude: Number(loja.latitude), longitude: Number(loja.longitude) };
    const local = await localizarEntrega(endereco, pontoConfirmado);
    const raio = Number(loja.raio_entrega_km);
    const recusarForaDoRaio = (km) => {
        throw erroDeNegocio(400, `O local da entrega está fora da área de entrega da loja: fica a ${formatarKm(km)} km e a loja entrega até ${formatarKm(raio)} km.`);
    };

    // A rota nunca é menor que a linha reta: longe demais em linha reta nem precisa consultar.
    const linhaReta = distanciaLinhaRetaKm(origem, local);
    if (linhaReta > raio) recusarForaDoRaio(linhaReta);

    const { km, estimada } = await rotasService.distanciaDeCarro(origem, local);
    if (km > raio) recusarForaDoRaio(km);

    return {
        distancia_km: Number(km.toFixed(2)),
        frete: Number((Number(loja.taxa_entrega_fixa) + km * Number(loja.taxa_entrega_por_km)).toFixed(2)),
        estimada,
        local
    };
}

/** Só segue para o pagamento com o valor que o cliente viu; se mudou, 409 para ele conferir o novo. */
function exigirFreteConfirmado(frete, confirmado) {
    if (typeof confirmado !== 'number' || !Number.isFinite(confirmado)) {
        throw erroDeNegocio(400, 'Atualize a página e confira o valor da entrega antes de pagar.');
    }
    if (Math.round(confirmado * 100) !== Math.round(frete * 100)) {
        const valor = frete.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        throw erroDeNegocio(409, `O valor da entrega mudou para ${valor}. Confira o novo total e confirme de novo.`);
    }
}

module.exports = { lerEnderecoEntrega, calcularFrete, exigirFreteConfirmado };
