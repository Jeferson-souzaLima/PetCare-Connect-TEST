/*
 * Campos de produto e serviço do lojista, conferidos na criação e na edição
 * (a edição grava todos os campos de novo). Preço zero deixava o item "de
 * graça" na vitrine e o Mercado Pago recusa cobrança sem valor.
 */
const PRECO_MAXIMO = 1000000;
const DURACAO_MAXIMA_MIN = 24 * 60;

const numero = (valor) => (valor === '' || valor === null || valor === undefined ? NaN : Number(valor));

/**
 * Preço em reais com até 2 casas. Item ativo precisa de preço maior que zero; um
 * inativo (fora da vitrine) pode ficar com zero, para a loja conseguir desativá-lo.
 */
function precoValido(valor, ativo) {
    const preco = numero(valor);
    const minimoOk = Number(ativo ?? 1) === 0 ? preco >= 0 : preco > 0;
    return Number.isFinite(preco) && minimoOk && preco <= PRECO_MAXIMO && Math.round(preco * 100) === preco * 100;
}

/**
 * Mensagem do primeiro problema encontrado, ou null quando está tudo certo.
 * Na edição (exigirEstoque false) o estoque pode ficar de fora: a loja mantém o atual.
 */
function validarProduto({ nome, preco, estoque, ativo }, { exigirEstoque = true } = {}) {
    if (!String(nome ?? '').trim()) return 'Informe o nome do produto.';
    if (!precoValido(preco, ativo)) return 'Informe um preço maior que zero (ex.: 12,90).';
    // Obrigatório no cadastro: sem estoque o produto não aparece na vitrine nem pode ser comprado.
    if (estoque === undefined && !exigirEstoque) return null;
    const quantidade = numero(estoque);
    if (!Number.isInteger(quantidade) || quantidade < 0) return 'Informe o estoque: um número inteiro, zero ou maior.';
    return null;
}

function validarServico({ nome, preco, duracao_min: duracao, ativo }) {
    if (!String(nome ?? '').trim()) return 'Informe o nome do serviço.';
    if (!precoValido(preco, ativo)) return 'Informe um preço maior que zero (ex.: 49,90).';
    const minutos = numero(duracao);
    if (!Number.isInteger(minutos) || minutos < 1 || minutos > DURACAO_MAXIMA_MIN) return 'Informe a duração em minutos (de 1 a 1440).';
    return null;
}

module.exports = { validarProduto, validarServico };
