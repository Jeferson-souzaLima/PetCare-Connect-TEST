const assert = require('node:assert/strict');
const test = require('node:test');
const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

const db = require('../db');
const pedidosRoutes = require('../Routes/pedidos');

const LINHA = { id: 16, loja_id: 14, nome_loja: 'ATY TESTE', data_pedido: '2026-11-28 21:40:00', status: 'entregue', subtotal: '2.00', valor_entrega: '0.00', total: '2.00', modalidade_entrega: 'retirada', tipo: 'produto', preco_unitario: '1.00', quantidade: 1 };

test('GET /pedidos/meus traz a foto principal de cada produto (ou null) e só os pedidos do cliente', async (t) => {
    const consultas = simularBanco(t, db, [[/FROM pedidos p/, [
        { ...LINHA, item_id: 1, produto_id: 50, nome_item: 'Ração', imagem: 'produtos/racao.webp' },
        { ...LINHA, item_id: 2, produto_id: 51, nome_item: 'Coleira', imagem: null }
    ]]]);
    const r = await comServidor('/pedidos', pedidosRoutes, (b) => pedir(b, 'GET', '/pedidos/meus', USUARIOS.cliente));

    assert.equal(r.status, 200);
    assert.deepEqual(r.body[0].itens.map((i) => i.imagem), ['produtos/racao.webp', null]);
    assert.match(consultas[0].sql, /ORDER BY pi\.principal DESC, pi\.id ASC LIMIT 1/);
    assert.deepEqual(consultas[0].values, [USUARIOS.cliente.id]);
});
