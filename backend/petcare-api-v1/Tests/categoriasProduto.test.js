const assert = require('node:assert/strict');
const test = require('node:test');
const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

const db = require('../db');
const produtosRoutes = require('../Routes/produtos');

/*
 * Categorias de produto: lista pública, categoria obrigatória no cadastro (e conferida no
 * banco), opcional na edição e filtro ?categoria=slug na lista de produtos.
 */
const PRODUTO = { nome: 'Ração', preco: '50.00', estoque: 3, marca: 'Golden', conteudo_valor: '15', conteudo_unidade: 'kg', ficha: { especies: ['Gato'] } };
const CATEGORIAS = [{ id: 1, nome: 'Rações', slug: 'racoes' }, { id: 8, nome: 'Acessórios', slug: 'acessorios' }];

function bancoDeProdutos(t) {
    return simularBanco(t, db, [
        [/FROM categorias_produto ORDER BY/, CATEGORIAS],
        [/FROM categorias_produto WHERE id = \?/, (v) => (CATEGORIAS.some((c) => c.id === Number(v[0])) ? [{ id: v[0] }] : [])],
        [/^\s*INSERT INTO produtos/, { insertId: 9 }],
        [/^\s*UPDATE produtos/, { affectedRows: 1 }],
        [/COUNT\(\*\) AS total/, [{ total: 0 }]],
        [/SELECT item_id FROM/, []],
        [/FROM produtos/, [{ produto_id: 1, loja_id: 2, ativo: 1 }]]
    ]);
}

const comProdutos = (fn) => comServidor('/produtos', produtosRoutes, fn);

test('GET /produtos/categorias é público e vem na ordem da grade', async (t) => {
    const consultas = bancoDeProdutos(t);
    const r = await comProdutos((b) => pedir(b, 'GET', '/produtos/categorias'));
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, CATEGORIAS);
    assert.match(consultas[0].sql, /ORDER BY ordem, id/);
});

test('cadastro exige uma categoria que existe; com ela, grava no produto', async (t) => {
    const consultas = bancoDeProdutos(t);
    await comProdutos(async (b) => {
        const sem = await pedir(b, 'POST', '/produtos', USUARIOS.lojista, PRODUTO);
        assert.equal(sem.status, 400);
        assert.match(sem.body.mensagem, /categoria/);
        for (const categoria of ['abc', 0, -1, 1.5]) {
            assert.equal((await pedir(b, 'POST', '/produtos', USUARIOS.lojista, { ...PRODUTO, categoria_id: categoria })).status, 400, String(categoria));
        }
        const inexistente = await pedir(b, 'POST', '/produtos', USUARIOS.lojista, { ...PRODUTO, categoria_id: 99 });
        assert.equal(inexistente.status, 400);
        assert.match(inexistente.body.mensagem, /Categoria inválida/);
        assert.equal(consultas.some((c) => /^INSERT/.test(c.sql)), false, 'nada gravado até aqui');

        assert.equal((await pedir(b, 'POST', '/produtos', USUARIOS.lojista, { ...PRODUTO, categoria_id: '8' })).status, 201);
    });
    const insert = consultas.find((c) => /^INSERT INTO produtos/.test(c.sql));
    assert.match(insert.sql, /loja_id, categoria_id,/);
    assert.equal(insert.values[8], 8);
});

test('edição: sem categoria mantém a atual; com categoria, confere e grava', async (t) => {
    const consultas = bancoDeProdutos(t);
    await comProdutos(async (b) => {
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...PRODUTO, ativo: 1 })).status, 200);
        // Produto antigo (sem categoria) ativado/desativado na lista: vem com categoria_id null.
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...PRODUTO, ativo: 0, categoria_id: null })).status, 200);
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...PRODUTO, ativo: 1, categoria_id: 99 })).status, 400);
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...PRODUTO, ativo: 1, categoria_id: 1 })).status, 200);
    });
    const [mantem, nula, muda] = consultas.filter((c) => /^UPDATE produtos/.test(c.sql));
    assert.doesNotMatch(mantem.sql, /categoria_id/);
    assert.doesNotMatch(nula.sql, /categoria_id/);
    assert.match(muda.sql, /categoria_id = \?/);
    assert.equal(consultas.filter((c) => /^UPDATE produtos/.test(c.sql)).length, 3, 'categoria inexistente não grava');
});

test('lista de produtos filtra por categoria (slug como parâmetro) e recusa slug malformado', async (t) => {
    const consultas = bancoDeProdutos(t);
    await comProdutos(async (b) => {
        assert.equal((await pedir(b, 'GET', '/produtos?categoria=racoes&q=golden')).status, 200);
        for (const slug of ['RAÇÕES', 'a b', "racoes'--", 'x'.repeat(61)]) {
            assert.equal((await pedir(b, 'GET', `/produtos?categoria=${encodeURIComponent(slug)}`)).status, 400, slug);
        }
    });
    const [total, lista] = consultas.filter((c) => /FROM produtos p/.test(c.sql));
    for (const consulta of [total, lista]) {
        assert.match(consulta.sql, /p\.categoria_id = \(SELECT c\.id FROM categorias_produto c WHERE c\.slug = \?\)/);
        assert.ok(consulta.values.includes('racoes'));
        assert.equal(consulta.values.indexOf('%golden%') < consulta.values.indexOf('racoes'), true, 'busca antes da categoria, como no SQL');
    }
});
