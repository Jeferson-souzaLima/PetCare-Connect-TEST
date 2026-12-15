/*
 * Campos de produto e serviço do lojista, conferidos na criação e na edição
 * (a edição grava todos os campos de novo). Preço zero deixava o item "de
 * graça" na vitrine e o Mercado Pago recusa cobrança sem valor.
 */
const PRECO_MAXIMO = 1000000;
const DURACAO_MAXIMA_MIN = 24 * 60;

const vazio = (valor) => valor === '' || valor === null || valor === undefined;
const numero = (valor) => (vazio(valor) ? NaN : Number(valor));
// Até 2 casas decimais. Compara com folga: em ponto flutuante 79.9 * 100 é 7990.000000000001.
const emCentavos = (valor) => Math.abs(Math.round(valor * 100) - valor * 100) < 1e-6;

/**
 * Preço em reais com até 2 casas. Item ativo precisa de preço maior que zero; um
 * inativo (fora da vitrine) pode ficar com zero, para a loja conseguir desativá-lo.
 */
function precoValido(valor, ativo) {
    const preco = numero(valor);
    const minimoOk = Number(ativo ?? 1) === 0 ? preco >= 0 : preco > 0;
    return Number.isFinite(preco) && minimoOk && preco <= PRECO_MAXIMO && emCentavos(preco);
}

/** Data 'AAAA-MM-DD' que existe no calendário. */
function dataValida(texto) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
    const data = new Date(`${texto}T00:00:00Z`);
    return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === texto;
}

/**
 * Promoção opcional: preço promocional maior que zero e menor que o normal; a data de fim
 * (último dia que vale) é opcional e só faz sentido com o preço promocional.
 */
function problemaNaPromocao({ preco, preco_promocional: promocional, promocao_ate: ate }) {
    if (vazio(promocional)) {
        return vazio(ate) ? null : 'Informe o preço promocional para definir até quando ele vale.';
    }
    const valor = numero(promocional);
    if (!Number.isFinite(valor) || valor <= 0 || !emCentavos(valor)) return 'Informe um preço promocional maior que zero (ex.: 9,90).';
    if (valor >= numero(preco)) return 'O preço promocional precisa ser menor que o preço normal.';
    if (!vazio(ate) && !dataValida(String(ate))) return 'Informe uma data válida para o fim da promoção.';
    return null;
}

/** Id de categoria no formato certo (se ela existe, o controller confere no banco). */
const categoriaNoFormato = (valor) => Number.isInteger(numero(valor)) && numero(valor) > 0;

/**
 * Mensagem do primeiro problema encontrado, ou null quando está tudo certo.
 * Na edição (exigirEstoque e exigirCategoria false) estoque e categoria podem ficar de fora
 * (categoria vazia também): a loja mantém os atuais. Enviada, a categoria precisa ser válida.
 */
function validarProduto(produto, { exigirEstoque = true, exigirCategoria = true } = {}) {
    const { nome, preco, estoque, ativo, categoria_id: categoria } = produto;
    if (!String(nome ?? '').trim()) return 'Informe o nome do produto.';
    if ((!vazio(categoria) || exigirCategoria) && !categoriaNoFormato(categoria)) return 'Escolha a categoria do produto.';
    if (!precoValido(preco, ativo)) return 'Informe um preço maior que zero (ex.: 12,90).';
    // Obrigatório no cadastro: sem estoque o produto não aparece na vitrine nem pode ser comprado.
    if (estoque !== undefined || exigirEstoque) {
        const quantidade = numero(estoque);
        if (!Number.isInteger(quantidade) || quantidade < 0) return 'Informe o estoque: um número inteiro, zero ou maior.';
    }
    return problemaNaPromocao(produto);
}

/**
 * Promoção no formato do banco. Campo ausente (undefined) não entra: a edição mantém a atual;
 * preço promocional vazio tira a promoção (e a data junto).
 */
function promocaoParaGravar({ preco_promocional: promocional, promocao_ate: ate }) {
    if (promocional === undefined) return {};
    if (vazio(promocional)) return { preco_promocional: null, promocao_ate: null };
    return { preco_promocional: numero(promocional), promocao_ate: vazio(ate) ? null : String(ate) };
}

function validarServico({ nome, preco, duracao_min: duracao, ativo }) {
    if (!String(nome ?? '').trim()) return 'Informe o nome do serviço.';
    if (!precoValido(preco, ativo)) return 'Informe um preço maior que zero (ex.: 49,90).';
    const minutos = numero(duracao);
    if (!Number.isInteger(minutos) || minutos < 1 || minutos > DURACAO_MAXIMA_MIN) return 'Informe a duração em minutos (de 1 a 1440).';
    return null;
}

module.exports = { validarProduto, validarServico, promocaoParaGravar };
