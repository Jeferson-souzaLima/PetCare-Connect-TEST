const { consultar } = require('../utils/transacao');
const { registrarErroInterno } = require('../utils/erroInterno');

/*
 * Selo "Mais vendido": o produto está entre os 3 mais vendidos da própria loja nos
 * últimos 30 dias, com pelo menos 3 unidades vendidas (pedidos pagos, em andamento
 * ou entregues). Compara cada produto só com a sua loja, para lojas pequenas também
 * terem os seus destaques. A lista é refeita no máximo a cada 15 minutos.
 */
const POSICOES_POR_LOJA = 3;
const MINIMO_UNIDADES = 3;
const DIAS = 30;
const VALIDADE_MS = 15 * 60 * 1000;
const STATUS_VENDIDO = ['pago', 'em_preparo', 'pronto_para_retirada', 'em_entrega', 'entregue'];

let cache = { ids: new Set(), ate: 0 };
let emAndamento = null;

async function carregar() {
    const linhas = await consultar(
        `SELECT item_id FROM (
            SELECT ip.item_id,
                SUM(ip.quantidade) AS unidades,
                ROW_NUMBER() OVER (PARTITION BY pe.loja_id ORDER BY SUM(ip.quantidade) DESC, ip.item_id) AS posicao
            FROM itenspedido ip
            INNER JOIN pedidos pe ON pe.id = ip.pedido_id
            WHERE ip.tipo = 'produto'
              AND pe.status IN (?)
              AND pe.data_pedido >= NOW() - INTERVAL ${DIAS} DAY
            GROUP BY pe.loja_id, ip.item_id
        ) ranking
        WHERE posicao <= ? AND unidades >= ?`,
        [STATUS_VENDIDO, POSICOES_POR_LOJA, MINIMO_UNIDADES]
    );
    return new Set(linhas.map((linha) => Number(linha.item_id)));
}

/** Ids dos produtos "Mais vendido". Se a consulta falhar, segue com a lista anterior (o selo é só um destaque). */
async function idsMaisVendidos() {
    if (Date.now() < cache.ate) return cache.ids;
    if (!emAndamento) {
        emAndamento = carregar()
            .then((ids) => { cache = { ids, ate: Date.now() + VALIDADE_MS }; })
            .catch((erro) => {
                registrarErroInterno('maisVendidosService: calcular mais vendidos', erro);
                cache = { ...cache, ate: Date.now() + 60 * 1000 };
            })
            .finally(() => { emAndamento = null; });
    }
    await emAndamento;
    return cache.ids;
}

/** Marca mais_vendido nos produtos (itens de outro tipo ficam como estão). */
async function marcarMaisVendidos(itens) {
    if (!Array.isArray(itens) || !itens.length) return itens;
    const ids = await idsMaisVendidos();
    return itens.map((item) => (item.tipo && item.tipo !== 'produto' ? item : { ...item, mais_vendido: ids.has(Number(item.id)) }));
}

/** Só para os testes: esquece a lista guardada. */
function limparCache() {
    cache = { ids: new Set(), ate: 0 };
}

module.exports = { idsMaisVendidos, marcarMaisVendidos, limparCache, POSICOES_POR_LOJA, MINIMO_UNIDADES };
