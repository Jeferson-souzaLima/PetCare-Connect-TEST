const assert = require('node:assert/strict');
const test = require('node:test');
const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

const db = require('../db');
const produtosRoutes = require('../Routes/produtos');
const servicosRoutes = require('../Routes/servicos');
const { validarProduto, validarServico } = require('../utils/validarCatalogo');

test('produto: preço maior que zero e estoque inteiro, zero ou mais', () => {
    assert.equal(validarProduto({ categoria_id: 1, nome: 'Ração', preco: '12.90', estoque: 0 }), null);
    for (const estoque of [undefined, null, '']) {
        assert.match(validarProduto({ categoria_id: 1, nome: 'Ração', preco: 5, estoque }), /estoque/, `estoque obrigatório (${estoque})`);
    }
    for (const preco of [0, '0', '0.00', -1, '', null, 'abc', '1.999']) {
        assert.match(validarProduto({ categoria_id: 1, nome: 'Ração', preco, estoque: 1 }), /preço/, String(preco));
    }
    assert.match(validarProduto({ categoria_id: 1, nome: 'Ração', preco: 5, estoque: -1 }), /estoque/);
    assert.match(validarProduto({ categoria_id: 1, nome: 'Ração', preco: 5, estoque: 1.5 }), /estoque/);
    assert.match(validarProduto({ categoria_id: 1, nome: '  ', preco: 5 }), /nome/);
    // Item antigo com preço zero ainda pode ser desativado (sai da vitrine).
    assert.equal(validarProduto({ categoria_id: 1, nome: 'Ração', preco: '0.00', estoque: 0, ativo: 0 }), null);
    assert.match(validarProduto({ categoria_id: 1, nome: 'Ração', preco: -1, estoque: 0, ativo: 0 }), /preço/);
});

test('serviço: preço maior que zero e duração em minutos', () => {
    assert.equal(validarServico({ nome: 'Banho', preco: '49.90', duracao_min: '30' }), null);
    assert.match(validarServico({ nome: 'Banho', preco: '0.00', duracao_min: 30 }), /preço/);
    assert.match(validarServico({ nome: 'Banho', preco: 10, duracao_min: 0 }), /duração/);
    assert.match(validarServico({ nome: 'Banho', preco: 10 }), /duração/);
});

test('criar e editar produto ou serviço com preço zero: 400 sem gravar', async (t) => {
    const consultas = simularBanco(t, db, [
        [/FROM produtos/, [{ produto_id: 1, loja_id: 2, ativo: 1 }]],
        [/FROM servicos WHERE id = \?/, [{ id: 1, loja_id: 2 }]]
    ]);
    const produto = { nome: 'Ração', preco: '0.00', estoque: 3 };
    const servico = { nome: 'Banho', preco: 0, duracao_min: 30 };

    const respostas = [
        await comServidor('/produtos', produtosRoutes, (b) => pedir(b, 'POST', '/produtos', USUARIOS.lojista, produto)),
        await comServidor('/produtos', produtosRoutes, (b) => pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, produto)),
        await comServidor('/servicos', servicosRoutes, (b) => pedir(b, 'POST', '/servicos', USUARIOS.lojista, servico)),
        await comServidor('/servicos', servicosRoutes, (b) => pedir(b, 'PUT', '/servicos/1', USUARIOS.lojista, servico))
    ];
    assert.deepEqual(respostas.map((r) => r.status), [400, 400, 400, 400]);
    assert.ok(!consultas.some((c) => /^(INSERT|UPDATE)/.test(c.sql)));
});

test('editar produto sem enviar estoque mantém o estoque atual (não desfaz as vendas)', async (t) => {
    const consultas = simularBanco(t, db, [
        [/^\s*UPDATE produtos/, { affectedRows: 1 }],
        [/FROM produtos/, [{ produto_id: 1, loja_id: 2, ativo: 1 }]]
    ]);
    const semEstoque = { nome: 'Ração', descricao: '', preco: '12.90', ativo: 0 };

    await comServidor('/produtos', produtosRoutes, async (b) => {
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, semEstoque)).status, 200);
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...semEstoque, estoque: 7 })).status, 200);
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...semEstoque, estoque: '' })).status, 400);
        assert.equal((await pedir(b, 'POST', '/produtos', USUARIOS.lojista, semEstoque)).status, 400, 'no cadastro o estoque é obrigatório');
    });

    const updates = consultas.filter((c) => /^UPDATE produtos/.test(c.sql));
    assert.equal(updates.length, 2);
    assert.doesNotMatch(updates[0].sql, /estoque/);
    assert.deepEqual(updates[0].values, ['Ração', '', '12.90', 0, '1']);
    assert.match(updates[1].sql, /estoque = \?/);
    assert.deepEqual(updates[1].values, ['Ração', '', '12.90', 7, 0, '1']);
});

test('preços comuns com centavos são aceitos (ponto flutuante: 79.9 * 100 ≠ 7990)', () => {
    for (const preco of ['79.90', '19.90', '1.10', '4.35', '0.29', '1234.56', 89.9]) {
        assert.equal(validarProduto({ categoria_id: 1, nome: 'Ração', preco, estoque: 1 }), null, String(preco));
        assert.equal(validarServico({ nome: 'Banho', preco, duracao_min: 30 }), null, String(preco));
    }
    for (const preco of ['1.999', '12.345']) {
        assert.match(validarProduto({ categoria_id: 1, nome: 'Ração', preco, estoque: 1 }), /preço/, preco);
    }
});
