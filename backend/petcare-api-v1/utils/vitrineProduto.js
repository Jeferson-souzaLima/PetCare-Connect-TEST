/**
 * Condição SQL de "produto na vitrine": ativo e com estoque. Sem estoque o produto
 * não aparece para o cliente (não daria para comprar). prefixo: alias da tabela, ex.: "p.".
 */
function produtoNaVitrineSql(prefixo = '') {
    return `(${prefixo}ativo = 1 AND ${prefixo}estoque > 0)`;
}

/**
 * Promoção valendo hoje: preço promocional menor que o normal e, se houver data de fim,
 * ainda não passou (o último dia conta). CURDATE() está no horário das lojas (db.js).
 */
function promocaoVigenteSql(prefixo = '') {
    return `(${prefixo}preco_promocional IS NOT NULL AND ${prefixo}preco_promocional < ${prefixo}preco`
        + ` AND (${prefixo}promocao_ate IS NULL OR ${prefixo}promocao_ate >= CURDATE()))`;
}

/** Preço que o cliente paga hoje: o promocional enquanto vale, senão o normal. */
function precoVigenteSql(prefixo = '') {
    return `CASE WHEN ${promocaoVigenteSql(prefixo)} THEN ${prefixo}preco_promocional ELSE ${prefixo}preco END`;
}

/**
 * Campos de preço das vitrines: "preco" (o que o cliente paga hoje) e "preco_original"
 * (o preço normal, só durante a promoção, para o "de R$ X por R$ Y").
 */
function camposPrecoSql(prefixo = '') {
    return `${precoVigenteSql(prefixo)} AS preco,`
        + ` CASE WHEN ${promocaoVigenteSql(prefixo)} THEN ${prefixo}preco ELSE NULL END AS preco_original`;
}

module.exports = { produtoNaVitrineSql, promocaoVigenteSql, precoVigenteSql, camposPrecoSql };
