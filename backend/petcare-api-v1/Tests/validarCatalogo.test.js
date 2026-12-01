const assert = require('node:assert/strict');
const test = require('node:test');
const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

const db = require('../db');
const produtosRoutes = require('../Routes/produtos');
const servicosRoutes = require('../Routes/servicos');
const { validarProduto, validarServico } = require('../utils/validarCatalogo');

test('produto: preço maior que zero e estoque inteiro, zero ou mais', () => {
    assert.equal(validarProduto({ nome: 'Ração', preco: '12.90', estoque: 0 }), null);
    assert.equal(validarProduto({ nome: 'Ração', preco: 5 }), null, 'estoque opcional');
    for (const preco of [0, '0', '0.00', -1, '', null, 'abc', '1.999']) {
        assert.match(validarProduto({ nome: 'Ração', preco, estoque: 1 }), /preço/, String(preco));
    }
    assert.match(validarProduto({ nome: 'Ração', preco: 5, estoque: -1 }), /estoque/);
    assert.match(validarProduto({ nome: 'Ração', preco: 5, estoque: 1.5 }), /estoque/);
    assert.match(validarProduto({ nome: '  ', preco: 5 }), /nome/);
    // Item antigo com preço zero ainda pode ser desativado (sai da vitrine).
    assert.equal(validarProduto({ nome: 'Ração', preco: '0.00', ativo: 0 }), null);
    assert.match(validarProduto({ nome: 'Ração', preco: -1, ativo: 0 }), /preço/);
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
