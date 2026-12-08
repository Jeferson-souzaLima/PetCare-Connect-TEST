const axios = require('axios');
const { criarConsultaLimitada } = require('../utils/consultaLimitada');
const { distanciaLinhaRetaKm } = require('../utils/distanciaLinhaReta');
const { registrarErroInterno } = require('../utils/erroInterno');

/*
 * Distância de carro entre dois pontos. Único arquivo que conhece o serviço de rotas:
 * para trocar de provedor (ex.: Google Routes), basta mudar buscarRotaKm.
 *
 * Hoje: servidor público do OSRM, mantido pela FOSSGIS com mapas do OpenStreetMap. Regras de uso:
 * no máximo 1 consulta por segundo, User-Agent próprio e crédito na tela. Não tem garantia de
 * disponibilidade. https://routing.openstreetmap.de/about.html
 */
const OSRM = 'https://routing.openstreetmap.de/routed-car/route/v1/driving';
const USER_AGENT = 'PetCare Connect/1.0 (+https://www.petcareconnectapp.com.br)';
const TEMPO_LIMITE_MS = 5000;
const MAXIMO_NA_FILA = 5;

// Sem a rota, o frete sai da linha reta com este acréscimo, para a venda não parar.
const ACRESCIMO_SEM_ROTA = 1.5;

const consultas = criarConsultaLimitada({ maximoNaFila: MAXIMO_NA_FILA });

// 5 casas decimais (cerca de 1 metro): pontos iguais reaproveitam a rota guardada.
const ponto = ({ latitude, longitude }) => `${Number(longitude).toFixed(5)},${Number(latitude).toFixed(5)}`;

async function buscarRotaKm(origem, destino) {
    const trajeto = `${ponto(origem)};${ponto(destino)}`;
    return consultas.consultar(trajeto, async () => {
        const { data } = await axios.get(`${OSRM}/${trajeto}`, {
            params: { overview: 'false' },
            headers: { 'User-Agent': USER_AGENT },
            timeout: TEMPO_LIMITE_MS
        });
        const metros = data?.routes?.[0]?.distance;
        if (data?.code !== 'Ok' || !Number.isFinite(metros)) throw new Error('Rota não encontrada.');
        return metros / 1000;
    });
}

/**
 * { km, estimada }: km da rota de carro; se o serviço falhar, estimada = true e km é a linha
 * reta com acréscimo. A rota nunca é menor que a linha reta (ponto longe de qualquer rua).
 */
exports.distanciaDeCarro = async (origem, destino) => {
    const linhaReta = distanciaLinhaRetaKm(origem, destino);
    try {
        return { km: Math.max(await buscarRotaKm(origem, destino), linhaReta), estimada: false };
    } catch (erro) {
        registrarErroInterno('rotasService.distanciaDeCarro', erro);
        return { km: linhaReta * ACRESCIMO_SEM_ROTA, estimada: true };
    }
};

/** Esvazia a memória e a fila (usado nos testes). */
exports.limparMemoria = consultas.limpar;
