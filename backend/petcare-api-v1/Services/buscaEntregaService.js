const { calcularFrete, exigirFreteConfirmado, lerEnderecoEntrega } = require('./freteService');

const LIMITE_ENDERECO = 255;

/** Endereço em uma linha, como a loja recebe (ex.: "Rua A, 10 - apto 2 - Centro, Cotia/SP, CEP 06700000"). */
function enderecoEmTexto({ logradouro, numero, complemento, bairro, cidade, uf, cep }) {
    const rua = [`${logradouro}, ${numero}`, complemento, bairro].filter(Boolean).join(' - ');
    return `${rua}, ${cidade}/${uf}, CEP ${cep}`.slice(0, LIMITE_ENDERECO);
}

/**
 * Busca e entrega pedida pelo cliente no agendamento. O valor é recalculado
 * aqui, com a mesma regra do frete dos pedidos, para o endereço que a loja
 * recebe; precisa ser igual ao que o cliente confirmou no site.
 * Sem pedido de busca e entrega, devolve null.
 */
async function prepararBuscaEntrega(lojaId, corpo) {
    if (corpo?.busca_entrega !== true) return null;

    const endereco = lerEnderecoEntrega(corpo.endereco);
    const { frete, local } = await calcularFrete({ lojaId, endereco, pontoConfirmado: corpo.ponto_confirmado });
    exigirFreteConfirmado(frete, corpo.frete_confirmado);

    return { valor: frete, endereco: enderecoEmTexto(endereco), latitude: local.latitude, longitude: local.longitude };
}

module.exports = { prepararBuscaEntrega };
