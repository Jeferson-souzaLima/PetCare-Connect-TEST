const assert = require('node:assert/strict');
const test = require('node:test');
const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

const db = require('../db');
const lojasRoutes = require('../Routes/lojas');

/*
 * PUT /lojas/:id aceitava qualquer "imagem" e CNPJ sem validação: uma loja
 * apontava a própria imagem para a foto de outra e, na troca seguinte, o
 * sistema apagava a foto alheia do armazenamento. A loja só muda por
 * /lojas/minha, que valida os dados.
 */
for (const metodo of ['PUT', 'DELETE']) {
    test(`${metodo} /lojas/:id não existe mais e não altera nada`, async (t) => {
        const consultas = simularBanco(t, db, [[/FROM lojas/, []]]);
        const r = await comServidor('/lojas', lojasRoutes, (b) =>
            pedir(b, metodo, '/lojas/2', USUARIOS.lojista, { imagem: 'https://pub.r2.dev/produtos/foto-de-outra-loja.jpg' }));
        assert.equal(r.status, 404);
        assert.equal(consultas.some((c) => /^\s*(UPDATE|DELETE)/.test(c.sql)), false);
    });
}

/*
 * Loja suspensa ou ainda não aprovada: a página da loja já respondia 404,
 * mas os produtos e serviços dela continuavam abrindo pelo link direto.
 */
const produtosRoutes = require('../Routes/produtos');
const servicosRoutes = require('../Routes/servicos');

test('produtos da loja só saem de loja aprovada (o SQL exige l.ativo = 1)', async (t) => {
    const consultas = simularBanco(t, db, [[/FROM produtos p/, []], [/./, []]]);
    const r = await comServidor('/produtos', produtosRoutes, (b) => pedir(b, 'GET', '/produtos/loja/6'));
    assert.equal(r.status, 200);
    assert.ok(consultas.some((c) => /FROM produtos p\s+JOIN lojas l ON l\.id = p\.loja_id AND l\.ativo = 1/.test(c.sql)));
});

test('produto de loja suspensa responde 404 pelo link direto', async (t) => {
    simularBanco(t, db, [[/FROM produtos p/, [{ produto_id: 7, produto_nome: 'Ração', ativo: 1, loja_id: 6, loja_ativa: 0 }]], [/./, []]]);
    const r = await comServidor('/produtos', produtosRoutes, (b) => pedir(b, 'GET', '/produtos/7'));
    assert.equal(r.status, 404);
});

for (const rota of ['/servicos/9', '/servicos/loja/6']) {
    test(`GET ${rota} só considera serviços de loja aprovada`, async (t) => {
        const consultas = simularBanco(t, db, [[/FROM servicos/, []]]);
        const r = await comServidor('/servicos', servicosRoutes, (b) => pedir(b, 'GET', rota));
        assert.ok([200, 404].includes(r.status));
        assert.ok(consultas.every((c) => /l\.ativo = 1/.test(c.sql)), consultas.map((c) => c.sql).join('\n'));
    });
}
