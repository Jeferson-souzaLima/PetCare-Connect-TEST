const { calcularFrete } = require('./pedidoCheckoutService');
const { erroDeNegocio } = require('../utils/transacao');

const LIMITE_ENDERECO = 255;

/**
 * Busca e entrega pedida pelo cliente no agendamento. O valor é recalculado
 * aqui, com a mesma regra do frete dos pedidos (loja com entrega ativa e
 * dentro do raio); o valor mostrado no site não é usado.
 * Sem pedido de busca e entrega, devolve null.
 */
async function prepararBuscaEntrega(lojaId, corpo) {
    if (corpo?.busca_entrega !== true) return null;

    const latitude = Number(corpo.latitude);
    const longitude = Number(corpo.longitude);

    if (corpo.latitude == null || corpo.longitude == null
        || !Number.isFinite(latitude) || !Number.isFinite(longitude)
        || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
        throw erroDeNegocio(400, 'Informe a localização para a busca e entrega.');
    }

    const { frete } = await calcularFrete({ lojaId, latitude, longitude });
    const endereco = typeof corpo.endereco_busca === 'string'
        ? corpo.endereco_busca.trim().slice(0, LIMITE_ENDERECO)
        : '';

    return { valor: frete, endereco: endereco || null, latitude, longitude };
}

module.exports = { prepararBuscaEntrega };
