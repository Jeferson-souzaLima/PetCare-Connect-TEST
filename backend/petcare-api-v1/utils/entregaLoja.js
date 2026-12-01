/**
 * Condição SQL de "a loja entrega de verdade": entrega ativada e loja localizada no mapa
 * (sem coordenadas não há como calcular o frete). prefixo: alias da tabela, ex.: "l.".
 */
function entregaDisponivelSql(prefixo = '') {
    return `(${prefixo}entrega_ativa = 1 AND ${prefixo}latitude IS NOT NULL AND ${prefixo}longitude IS NOT NULL)`;
}

module.exports = { entregaDisponivelSql };
