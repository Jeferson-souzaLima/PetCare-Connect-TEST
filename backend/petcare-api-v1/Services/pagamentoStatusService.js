const PagamentosModel = require('../Models/pagamentosModel');
const PedidosModel = require('../Models/pedidosModel');
const AgendamentosModel = require('../Models/agendamentosModel');
const MercadoPagoService = require('./mercadoPagoService');
const MercadoPagoOAuthService = require('./mercadoPagoOAuthService');
const EstornoService = require('./estornoService');
const { registrarErroInterno } = require('../utils/erroInterno');
const { mapearStatusMercadoPago, valorConfere } = require('../utils/statusPagamento');
const ImpulsionamentoService = require('./impulsionamentoService');
const { transacao } = require('../utils/transacao');

/** Chama uma função de model no estilo callback e devolve uma Promise. */
const emPromessa = (chamar) => new Promise((resolve, reject) =>
    chamar((erro, resultado) => (erro ? reject(erro) : resolve(resultado))));

/*
 * Pagamento aprovado que não confirmou a venda (prazo vencido, ou venda já
 * cancelada): o dinheiro não pode ficar com a loja sem a venda. Estorna
 * automaticamente; se falhar, fica pendente: o sistema tenta de novo a cada
 * 30 minutos e avisa os administradores e a loja.
 */
async function estornarPagamentoSemVenda(pagamentoInterno) {
    console.warn('Pagamento aprovado sem venda confirmada (prazo vencido ou venda já paga/cancelada). Estornando pagamento.', {
        pagamento_id: pagamentoInterno.id,
        referencia_id: pagamentoInterno.referencia_id
    });

    await EstornoService.estornarPagamento({ pagamento: pagamentoInterno, obrigatorio: true })
        .catch(erro => registrarErroInterno(`pagamentoStatusService: estorno pendente (pagamento ${pagamentoInterno.id})`, erro));
}

/*
 * A venda já foi paga por outra tentativa e o cliente pagou de novo (ex.: duas
 * abas do checkout). O pagamento interno continua com o primeiro aprovado; o
 * segundo é devolvido. Se o estorno falhar, o erro sobe: o webhook responde
 * 500 e o Mercado Pago reenvia o aviso, tentando de novo.
 */
async function estornarPagamentoDuplicado(pagamentoInterno, gatewayPaymentId, accessToken) {
    console.warn('Venda paga duas vezes. Estornando a segunda cobrança.', {
        pagamento_id: pagamentoInterno.id,
        gateway_payment_id: gatewayPaymentId
    });

    await MercadoPagoService.estornarPagamento(gatewayPaymentId, accessToken, `estorno-duplicado-${gatewayPaymentId}`);
}

/*
 * Reflete o novo status do pagamento no pedido ou agendamento de origem.
 * Retorna true quando um pagamento aprovado não confirmou a venda.
 *
 * Recusado, pendente, em análise: a venda continua aguardando pagamento,
 * para o cliente tentar de novo. Cancelado ou expirado libera o horário do
 * agendamento; o pedido é liberado quando a reserva de estoque vence.
 */
async function aplicarStatusNaReferencia(pagamentoInterno, novoStatus) {
    const { tipo_referencia: tipo, referencia_id: referenciaId } = pagamentoInterno;

    if (novoStatus === 'aprovado') {
        const modelo = { pedido: PedidosModel, agendamento: AgendamentosModel }[tipo];
        if (!modelo) return false;
        const resultado = await emPromessa((cb) => modelo.confirmarPagamento(referenciaId, cb));
        return resultado.affectedRows === 0;
    }

    if (tipo === 'agendamento' && (novoStatus === 'cancelado' || novoStatus === 'expirado')) {
        await emPromessa((cb) => AgendamentosModel.cancelarPorFaltaDePagamento(referenciaId, cb));
    }

    return false;
}

/**
 * Grava o ID do pagamento no gateway, o status e a tarifa, e aplica o
 * resultado no pedido/agendamento, tudo numa transação: se algo falhar, nada
 * fica gravado e o erro sobe (o webhook responde 500 e o Mercado Pago reenvia).
 * Pagamento aprovado sem venda é estornado depois do commit.
 */
async function registrarResultadoPagamento(pagamentoInterno, gatewayPaymentId, novoStatus, tarifaGateway = null) {
    const gatewayId = String(gatewayPaymentId);

    const semVenda = await transacao(async () => {
        if (tarifaGateway !== null) await PagamentosModel.updateTarifaGateway(pagamentoInterno.id, tarifaGateway);
        await emPromessa((cb) => PagamentosModel.updateGatewayPaymentId(pagamentoInterno.id, gatewayId, cb));
        await emPromessa((cb) => PagamentosModel.updateStatus(pagamentoInterno.id, novoStatus, cb));
        return aplicarStatusNaReferencia(pagamentoInterno, novoStatus);
    });

    console.log('Pagamento atualizado com sucesso:', {
        pagamento_id: pagamentoInterno.id,
        gateway_payment_id: gatewayId,
        status: novoStatus
    });

    if (semVenda) await estornarPagamentoSemVenda({ ...pagamentoInterno, gateway_payment_id: gatewayId });
}

/** Tarifa cobrada pelo Mercado Pago (sem a comissão da PetCare). */
function calcularTarifaGateway(pagamentoMercadoPago) {
    const tarifas = (pagamentoMercadoPago.fee_details || [])
        .filter(item => item.type === 'mercadopago_fee')
        .reduce((total, item) => total + Math.round(Number(item.amount || 0) * 100), 0);

    return tarifas / 100;
}

const buscarPorReferencia = (tipo, id) => new Promise((resolve, reject) =>
    PagamentosModel.getByReferencia(tipo, id, (erro, linhas) => (erro ? reject(erro) : resolve(linhas))));

/*
 * Localiza o pagamento interno a partir da external_reference.
 * Novo formato (split): "pagamento:<id>".
 * Formatos antigos (antes do split): "pedido:<id>" ou só o ID do agendamento.
 */
async function localizarPagamentoInterno(externalReference) {
    const referencia = String(externalReference || '');

    const novo = referencia.match(/^pagamento:(\d+)$/);
    if (novo) return PagamentosModel.getComLoja(Number(novo[1]));

    const antigo = referencia.match(/^(?:(pedido|agendamento):)?(\d+)$/);
    if (!antigo) return null;

    const pagamentos = await buscarPorReferencia(antigo[1] || 'agendamento', Number(antigo[2]));

    return pagamentos.find(p => p.status === 'pendente') || pagamentos[0] || null;
}

/**
 * Processa o aviso de pagamento do Mercado Pago (webhook já autenticado).
 * No split, o pagamento pertence à conta da loja: ele é consultado com o
 * token dela, e o pagamento interno precisa ser de uma venda dessa loja.
 * Pagamentos antigos (conta da PetCare) seguem com o token da plataforma.
 */
async function processarNotificacaoPagamento({ paymentId, mpUserId }) {

    const conta = await MercadoPagoOAuthService.obterContaPorUsuarioMercadoPago(mpUserId);
    const accessToken = conta ? await MercadoPagoOAuthService.obterAccessTokenDaLoja(conta.lojaId) : undefined;

    const pagamentoMercadoPago = await MercadoPagoService.buscarPagamento(paymentId, accessToken);

    if (!pagamentoMercadoPago) {
        console.error('Mercado Pago não retornou o pagamento:', paymentId);
        return;
    }

    // Impulsionamento: cobrança da própria PetCare (conta da plataforma), não é venda de loja.
    if (ImpulsionamentoService.ehReferenciaDeImpulsionamento(pagamentoMercadoPago.external_reference)) {
        return ImpulsionamentoService.processarPagamento(pagamentoMercadoPago, { pagoNaContaDeLoja: Boolean(conta) });
    }

    const pagamentoInterno = await localizarPagamentoInterno(pagamentoMercadoPago.external_reference);

    if (!pagamentoInterno) {
        console.error('Pagamento interno não encontrado:', {
            gateway_payment_id: pagamentoMercadoPago.id,
            external_reference: pagamentoMercadoPago.external_reference
        });
        return;
    }

    // Pagamento do split só vale se veio da conta da própria loja da venda.
    const ehSplit = pagamentoInterno.valor_comissao !== null && pagamentoInterno.valor_comissao !== undefined;
    const contaConfere = conta ? Number(pagamentoInterno.loja_id) === Number(conta.lojaId) : !ehSplit;

    if (!contaConfere) {
        console.error('Pagamento recebido por conta Mercado Pago que não é a da loja da venda:', {
            pagamento_id: pagamentoInterno.id,
            gateway_payment_id: pagamentoMercadoPago.id
        });
        return;
    }

    if (!valorConfere(Number(pagamentoMercadoPago.transaction_amount), Number(pagamentoInterno.valor))) {
        console.error('Valor do pagamento divergente:', {
            pagamento_id: pagamentoInterno.id,
            valor_esperado: Number(pagamentoInterno.valor),
            valor_pago: Number(pagamentoMercadoPago.transaction_amount),
            gateway_payment_id: pagamentoMercadoPago.id
        });
        return;
    }

    const novoStatus = mapearStatusMercadoPago(pagamentoMercadoPago.status);

    if (!novoStatus) {
        console.warn('Status Mercado Pago não mapeado:', pagamentoMercadoPago.status);
        return;
    }

    const gatewayId = String(pagamentoMercadoPago.id);
    const registrado = pagamentoInterno.gateway_payment_id ? String(pagamentoInterno.gateway_payment_id) : null;
    const outraTentativa = registrado !== null && registrado !== gatewayId;

    /*
     * Venda já paga (ou já estornada) por outra tentativa: o aviso atrasado de
     * uma tentativa abandonada (ex.: Pix vencido) não apaga o pagamento, e uma
     * segunda aprovação é cobrança em dobro, devolvida ao cliente.
     */
    if (outraTentativa && ['aprovado', 'estornado'].includes(pagamentoInterno.status)) {
        if (novoStatus === 'aprovado') await estornarPagamentoDuplicado(pagamentoInterno, gatewayId, accessToken);
        return;
    }

    /*
     * O Mercado Pago avisa o mesmo pagamento mais de uma vez. Aviso repetido
     * não é reprocessado (senão um aprovado repetido seria tratado como
     * pagamento sem venda), e estornado é definitivo.
     */
    if (pagamentoInterno.status === novoStatus || pagamentoInterno.status === 'estornado') {
        return;
    }

    const tarifa = novoStatus === 'aprovado' ? calcularTarifaGateway(pagamentoMercadoPago) : null;
    await registrarResultadoPagamento(pagamentoInterno, gatewayId, novoStatus, tarifa);
}

module.exports = {
    mapearStatusMercadoPago,
    valorConfere,
    aplicarStatusNaReferencia,
    registrarResultadoPagamento,
    calcularTarifaGateway,
    processarNotificacaoPagamento
};
