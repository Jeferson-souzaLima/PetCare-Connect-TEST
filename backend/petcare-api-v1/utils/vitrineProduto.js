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

/** Subconsulta da foto do produto: a principal ou, sem ela, a primeira. */
function fotoPrincipalSql(prefixo) {
    return `(SELECT pi.caminho FROM produtoimagens pi
    WHERE pi.produto_id = ${prefixo}id ORDER BY pi.principal DESC, pi.id ASC LIMIT 1)`;
}

/** Distância em km com uma casa; null quando não há localização. */
const arredondarKm = (km) => (km === null || km === undefined ? null : Math.round(Number(km) * 10) / 10);

/** Linha do banco → produto no formato dos cards da home (ProdutoCardHome). */
function produtoParaCard(linha) {
    return {
        tipo: 'produto',
        id: linha.id,
        nome: linha.nome,
        preco: linha.preco,
        preco_original: linha.preco_original,
        estoque: linha.estoque,
        distancia: arredondarKm(linha.distancia),
        imagens: linha.imagem ? [{ caminho: linha.imagem, principal: 1 }] : [],
        loja: { id: linha.loja_id, nome: linha.loja_nome, logo: linha.loja_logo }
    };
}

module.exports = {
    produtoNaVitrineSql, promocaoVigenteSql, precoVigenteSql, camposPrecoSql, fotoPrincipalSql, arredondarKm, produtoParaCard
};
