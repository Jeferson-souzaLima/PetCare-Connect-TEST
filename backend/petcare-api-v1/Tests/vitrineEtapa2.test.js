const assert = require('node:assert/strict');
const test = require('node:test');

const { comServidor, pedir, simularBanco } = require('./apoioAcesso');

const db = require('../db');
const feedRoutes = require('../Routes/feed');
const produtosRoutes = require('../Routes/produtos');
const produtosModel = require('../Models/produtosModel');
const maisVendidos = require('../Services/maisVendidosService');
const { filtrosProdutos } = require('../utils/filtrosCatalogo');

const chamar = (fn) => new Promise((resolve, reject) => fn((erro, resultado) => (erro ? reject(erro) : resolve(resultado))));

test('mais vendido: top 3 de cada loja em 30 dias, com pelo menos 3 unidades de pedidos vendidos', async (t) => {
    maisVendidos.limparCache();
    const consultas = simularBanco(t, db, [[/ROW_NUMBER\(\) OVER \(PARTITION BY pe\.loja_id/, [{ item_id: 40 }, { item_id: '7' }]]]);

    const marcados = await maisVendidos.marcarMaisVendidos([
        { tipo: 'produto', id: 40 }, { tipo: 'produto', id: 41 }, { id: 7 }, { tipo: 'servico', id: 40 }
    ]);
    assert.deepEqual(marcados.map((i) => i.mais_vendido), [true, false, true, undefined], 'serviço não ganha o selo');

    const [consulta] = consultas;
    assert.match(consulta.sql, /pe\.data_pedido >= NOW\(\) - INTERVAL 30 DAY/);
    assert.match(consulta.sql, /ip\.tipo = 'produto'/);
    assert.deepEqual(consulta.values, [['pago', 'em_preparo', 'pronto_para_retirada', 'em_entrega', 'entregue'], 3, 3]);

    // Guardado: a segunda chamada não consulta o banco de novo.
    await maisVendidos.idsMaisVendidos();
    assert.equal(consultas.length, 1);
});

test('mais vendido: se a consulta falhar, a vitrine segue sem o selo', async (t) => {
    maisVendidos.limparCache();
    t.mock.method(console, 'error', () => {});
    simularBanco(t, db, [[/ROW_NUMBER/, () => { throw new Error('banco fora'); }]]);
    const [item] = await maisVendidos.marcarMaisVendidos([{ tipo: 'produto', id: 1 }]);
    assert.equal(item.mais_vendido, false);
});

test('feed e catálogo trazem o selo mais_vendido nos produtos', async (t) => {
    maisVendidos.limparCache();
    simularBanco(t, db, [
        [/ROW_NUMBER\(\) OVER \(PARTITION BY pe\.loja_id/, [{ item_id: 40 }]],
        [/WITH itens AS/, [
            { tipo: 'produto', id: 40, loja_id: 8, nome: 'Ração', preco: '49.90', preco_original: null, estoque: 3, duracao_min: null, loja_nome: 'A', loja_imagem: null, distancia: null, faixa: 6, total: 2, imagem: null },
            { tipo: 'servico', id: 5, loja_id: 9, nome: 'Banho', preco: '60.00', preco_original: null, estoque: null, duracao_min: 45, loja_nome: 'B', loja_imagem: null, distancia: null, faixa: 6, total: 2, imagem: null }
        ]],
        [/COUNT\(\*\) AS total/, [{ total: 1 }]],
        [/WITH produtos_ordenados/, [{ produto_id: 40, produto_nome: 'Ração', preco: '49.90', preco_original: null, estoque: 3, ativo: 1, loja_id: 8, loja_nome: 'A' }]]
    ]);

    await comServidor('/feed', feedRoutes, async (base) => {
        const r = await pedir(base, 'GET', '/feed');
        assert.equal(r.status, 200);
        assert.deepEqual(r.body.dados.map((i) => i.mais_vendido), [true, undefined]);
    });
    await comServidor('/produtos', produtosRoutes, async (base) => {
        const r = await pedir(base, 'GET', '/produtos?page=1&limit=4');
        assert.equal(r.status, 200);
        assert.equal(r.body.dados[0].mais_vendido, true);
    });
});

test('ofertas: promocao=1 filtra a promoção valendo e ordena pelo maior desconto', async (t) => {
    assert.equal(filtrosProdutos({ promocao: '1' }).soPromocao, true);
    assert.equal(filtrosProdutos({}).soPromocao, false);
    assert.match(filtrosProdutos({ promocao: 'sim' }).erro, /promoção/);

    const consultas = simularBanco(t, db, [
        [/COUNT\(\*\) AS total/, [{ total: 0 }]],
        [/./, []]
    ]);
    await chamar((fim) => produtosModel.getPaginados(1, 4, filtrosProdutos({ promocao: '1' }), fim));
    const [total, lista] = consultas;
    assert.match(total.sql, /p\.preco_promocional IS NOT NULL AND p\.preco_promocional < p\.preco/);
    assert.match(lista.sql, /ORDER BY \(preco_original - preco\) \/ preco_original DESC/);
    assert.match(lista.sql, /ORDER BY \(pp\.preco_original - pp\.preco\) \/ pp\.preco_original DESC/);
});
