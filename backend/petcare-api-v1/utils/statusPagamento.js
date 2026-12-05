/*
 * Regras comuns aos avisos de pagamento do Mercado Pago (vendas e impulsionamentos).
 * Converte os status do Mercado Pago para os status aceitos pelo banco.
 */
const STATUS_MERCADO_PAGO = {
    approved: 'aprovado',
    rejected: 'recusado',
    cancelled: 'cancelado',
    expired: 'expirado',
    pending: 'pendente',
    in_process: 'pendente',
    in_mediation: 'pendente',
    refunded: 'estornado'
};

/** Retorna o status interno equivalente, ou null quando o status não é mapeado. */
function mapearStatusMercadoPago(statusMercadoPago) {
    return Object.prototype.hasOwnProperty.call(STATUS_MERCADO_PAGO, statusMercadoPago)
        ? STATUS_MERCADO_PAGO[statusMercadoPago]
        : null;
}

/** Verifica se o valor pago confere com o esperado (tolerância de 1 centavo). */
function valorConfere(valorPago, valorEsperado) {
    return (
        Number.isFinite(valorPago) &&
        Number.isFinite(valorEsperado) &&
        Math.abs(valorPago - valorEsperado) <= 0.01
    );
}

module.exports = { mapearStatusMercadoPago, valorConfere };
