const ImpulsionamentosModel = require('../Models/impulsionamentosModel');
const MercadoPagoService = require('./mercadoPagoService');
const { erroDeNegocio } = require('../utils/transacao');
const { registrarErroInterno, erroParaUsuario } = require('../utils/erroInterno');
const { mapearStatusMercadoPago, valorConfere } = require('../utils/statusPagamento');

/*
 * Impulsionamento de serviços e produtos: o lojista compra um plano e paga na conta Mercado Pago
 * da PetCare (sem split: é uma cobrança da plataforma, não uma venda da loja).
 * A external_reference "impulsionamento:<id>" leva o aviso do pagamento até a compra.
 */
const PREFIXO = 'impulsionamento:';
/** A venda só abre com IMPULSIONAMENTO_A_VENDA=true; fechada, o lojista vê "Em breve". Pagamentos já iniciados seguem valendo. */
const impulsionamentoAVenda = () => process.env.IMPULSIONAMENTO_A_VENDA === 'true';

const idValido = (id) => Number.isInteger(id) && id > 0;

const ehReferenciaDeImpulsionamento = (referencia) => /^impulsionamento:\d+$/.test(String(referencia || ''));

/** O serviço da própria loja (ownership), pronto para aparecer ao cliente. */
async function servicoImpulsionavel(servicoId, lojaId) {
    const servico = await ImpulsionamentosModel.buscarServicoDaLoja(servicoId, lojaId);
    if (!servico) throw erroDeNegocio(404, 'Serviço não encontrado.');
    if (!Number(servico.loja_ativa)) throw erroDeNegocio(400, 'Sua loja precisa estar aprovada para impulsionar serviços.');
    if (!Number(servico.ativo)) throw erroDeNegocio(400, 'Ative o serviço antes de impulsioná-lo.');
    return servico;
}

/** O produto da própria loja (ownership), pronto para aparecer ao cliente (ativo e com estoque). */
async function produtoImpulsionavel(produtoId, lojaId) {
    const produto = await ImpulsionamentosModel.buscarProdutoDaLoja(produtoId, lojaId);
    if (!produto) throw erroDeNegocio(404, 'Produto não encontrado.');
    if (!Number(produto.loja_ativa)) throw erroDeNegocio(400, 'Sua loja precisa estar aprovada para impulsionar produtos.');
    if (!Number(produto.ativo)) throw erroDeNegocio(400, 'Ative o produto antes de impulsioná-lo.');
    if (Number(produto.estoque) <= 0) throw erroDeNegocio(400, 'Reponha o estoque antes de impulsionar o produto.');
    return produto;
}

/** Inicia a compra de um serviço OU de um produto: confere o plano e o item e cria a cobrança. */
async function iniciarCompra({ lojaId, servicoId, produtoId, planoId }) {
    if (!impulsionamentoAVenda()) throw erroDeNegocio(403, 'O impulsionamento estará disponível em breve.');

    const deProduto = produtoId !== undefined;
    if (deProduto === (servicoId !== undefined) || !idValido(deProduto ? produtoId : servicoId) || !idValido(planoId)) {
        throw erroDeNegocio(400, 'Escolha um serviço ou um produto e o plano.');
    }

    const plano = await ImpulsionamentosModel.buscarPlano(planoId);
    if (!plano) throw erroDeNegocio(400, 'Plano de impulsionamento indisponível.');

    const item = deProduto
        ? await produtoImpulsionavel(produtoId, lojaId)
        : await servicoImpulsionavel(servicoId, lojaId);

    const id = await ImpulsionamentosModel.criar({ lojaId, servicoId, produtoId, plano });

    try {
        const preferencia = await MercadoPagoService.criarPreferencia({
            referenciaExterna: `${PREFIXO}${id}`,
            itens: [{
                id: `${PREFIXO}${id}`,
                title: `Impulsionamento ${plano.nome}: ${item.nome}`,
                quantity: 1,
                currency_id: 'BRL',
                unit_price: Number(plano.preco)
            }],
            retorno: deProduto ? '/lojista/produtos' : '/lojista/servicos'
        });
        return { impulsionamentoId: id, checkoutUrl: preferencia.init_point };
    } catch (erro) {
        // A cobrança não chegou ao lojista: a compra não pode ficar aguardando.
        await ImpulsionamentosModel.marcarRecusado(id, 'sem-preferencia')
            .catch((falha) => registrarErroInterno('impulsionamentoService: encerrar compra sem cobrança', falha));
        throw erroParaUsuario(502, 'Não foi possível iniciar o pagamento no Mercado Pago. Tente novamente em instantes.', erro);
    }
}

/**
 * Aviso de pagamento (webhook já autenticado). Só vale pago na conta da PetCare e com o
 * valor da compra. Aprovado ativa; recusado/cancelado/expirado encerra a tentativa;
 * estornado tira do ar. Avisos repetidos não mudam nada.
 */
async function processarPagamento(pagamentoMercadoPago, { pagoNaContaDeLoja }) {
    const id = Number(String(pagamentoMercadoPago.external_reference).slice(PREFIXO.length));

    if (pagoNaContaDeLoja) {
        console.error('Impulsionamento pago em conta de loja (deveria ser na conta da PetCare):', {
            impulsionamento_id: id,
            gateway_payment_id: pagamentoMercadoPago.id
        });
        return;
    }

    const impulsionamento = await ImpulsionamentosModel.buscarPorId(id);
    if (!impulsionamento) {
        console.error('Impulsionamento não encontrado:', { impulsionamento_id: id, gateway_payment_id: pagamentoMercadoPago.id });
        return;
    }

    if (!valorConfere(Number(pagamentoMercadoPago.transaction_amount), Number(impulsionamento.valor))) {
        console.error('Valor do impulsionamento divergente:', {
            impulsionamento_id: id,
            valor_esperado: Number(impulsionamento.valor),
            valor_pago: Number(pagamentoMercadoPago.transaction_amount),
            gateway_payment_id: pagamentoMercadoPago.id
        });
        return;
    }

    const status = mapearStatusMercadoPago(pagamentoMercadoPago.status);
    if (status === 'aprovado') {
        await ImpulsionamentosModel.ativar(id, pagamentoMercadoPago.id);
    } else if (['recusado', 'cancelado', 'expirado'].includes(status)) {
        await ImpulsionamentosModel.marcarRecusado(id, pagamentoMercadoPago.id);
    } else if (status === 'estornado') {
        await ImpulsionamentosModel.marcarEstornado(id);
    }
}

module.exports = { impulsionamentoAVenda, ehReferenciaDeImpulsionamento, iniciarCompra, processarPagamento };
