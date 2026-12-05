/**
 * Distância em km (haversine) entre um ponto e a loja, em SQL. Usa 3 parâmetros, nesta ordem:
 * latitude, longitude, latitude. LEAST evita ACOS(1.0000000002) = NULL quando o ponto é a própria loja.
 * prefixo: alias da tabela de lojas, ex.: "l.".
 */
function distanciaKmSql(prefixo = 'l.') {
    return `(6371 * ACOS(LEAST(1,
    COS(RADIANS(?)) * COS(RADIANS(${prefixo}latitude)) * COS(RADIANS(${prefixo}longitude) - RADIANS(?))
    + SIN(RADIANS(?)) * SIN(RADIANS(${prefixo}latitude)))))`;
}

module.exports = { distanciaKmSql };
