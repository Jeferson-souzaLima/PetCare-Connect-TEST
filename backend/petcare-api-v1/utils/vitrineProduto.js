/**
 * Condição SQL de "produto na vitrine": ativo e com estoque. Sem estoque o produto
 * não aparece para o cliente (não daria para comprar). prefixo: alias da tabela, ex.: "p.".
 */
function produtoNaVitrineSql(prefixo = '') {
    return `(${prefixo}ativo = 1 AND ${prefixo}estoque > 0)`;
}

module.exports = { produtoNaVitrineSql };
