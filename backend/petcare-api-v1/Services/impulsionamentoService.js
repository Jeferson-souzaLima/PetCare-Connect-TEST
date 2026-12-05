const ImpulsionamentosModel = require('../Models/impulsionamentosModel');
const MercadoPagoService = require('./mercadoPagoService');
const { erroDeNegocio } = require('../utils/transacao');
const { registrarErroInterno, erroParaUsuario } = require('../utils/erroInterno');
const { mapearStatusMercadoPago, valorConfere } = require('../utils/statusPagamento');

/*
 * Impulsionamento de serviços: o lojista compra um plano e paga na conta Mercado Pago
 * da PetCare (sem split: é uma cobrança da plataforma, não uma venda da loja).
 * A external_reference "impulsionamento:<id>" leva o aviso do pagamento até a compra.
 */
const PREFIXO = 'impulsionamento:';
const RETORNO_LOJISTA = '/lojista/servicos';

const ehReferenciaDeImpulsionamento = (referencia) => /^impulsionamento:\d+$/.test(String(referencia || ''));

/** Inicia a compra: confere plano e serviço (da própria loja, ativo) e cria a cobrança. */
async function iniciarCompra({ lojaId, servicoId, planoId }) {
    if (!Number.isInteger(servicoId) || servicoId < 1 || !Number.isInteger(planoId) || planoId < 1) {
        throw erroDeNegocio(400, 'Escolha o serviço e o plano.');
    }

    const plano = await ImpulsionamentosModel.buscarPlano(planoId);
    if (!plano) throw erroDeNegocio(400, 'Plano de impulsionamento indisponível.');

    // Ownership: o serviço precisa ser da loja do token.
    const servico = await ImpulsionamentosModel.buscarServicoDaLoja(servicoId, lojaId);
    if (!servico) throw erroDeNegocio(404, 'Serviço não encontrado.');
    if (!Number(servico.loja_ativa)) throw erroDeNegocio(400, 'Sua loja precisa estar aprovada para impulsionar serviços.');
    if (!Number(servico.ativo)) throw erroDeNegocio(400, 'Ative o serviço antes de impulsioná-lo.');

    const id = await ImpulsionamentosModel.criar({ lojaId, servicoId, plano });

    try {
        const preferencia = await MercadoPagoService.criarPreferencia({
            referenciaExterna: `${PREFIXO}${id}`,
            itens: [{
                id: `${PREFIXO}${id}`,
                title: `Impulsionamento ${plano.nome}: ${servico.nome}`,
                quantity: 1,
                currency_id: 'BRL',
                unit_price: Number(plano.preco)
            }],
            retorno: RETORNO_LOJISTA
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

module.exports = { ehReferenciaDeImpulsionamento, iniciarCompra, processarPagamento };
