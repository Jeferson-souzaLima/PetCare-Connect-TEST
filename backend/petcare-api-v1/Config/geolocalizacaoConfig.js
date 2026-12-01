module.exports = {

    RAIO_PADRAO_KM: 10,

    LIMITE_RESULTADOS: 20,

    // Feed da home: faixas de distância (km). Dentro de cada rodada, as lojas das faixas
    // mais próximas vêm antes; as faixas além do RAIO_PADRAO_KM ficam no fim do feed.
    FAIXAS_FEED_KM: [2, 5, 10, 25, 50, 100]

};