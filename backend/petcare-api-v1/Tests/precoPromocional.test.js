const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

const db = require('../db');
const produtosRoutes = require('../Routes/produtos');
const produtosModel = require('../Models/produtosModel');
const feedModel = require('../Models/feedModel');
const geolocalizacaoModel = require('../Models/geolocalizacaoModel');
const buscaModel = require('../Models/buscaModel');
const { validarProduto, promocaoParaGravar } = require('../utils/validarCatalogo');
const { camposPrecoSql, precoVigenteSql, promocaoVigenteSql } = require('../utils/vitrineProduto');

const chamar = (fn) => new Promise((resolve) => fn(() => resolve()));
const base = { nome: 'Ração', preco: '100.00', estoque: 3, categoria_id: 4, marca: 'Golden', conteudo_valor: 15, conteudo_unidade: 'kg', ficha: { especies: ['Cachorro'] } };

test('promoção vale com preço menor que o normal e até o último dia (inclusive)', () => {
    const condicao = promocaoVigenteSql('p.');
    assert.match(condicao, /p\.preco_promocional < p\.preco/);
    assert.match(condicao, /p\.promocao_ate IS NULL OR p\.promocao_ate >= CURDATE\(\)/);
    assert.equal(precoVigenteSql('p.'), `CASE WHEN ${condicao} THEN p.preco_promocional ELSE p.preco END`);
    assert.match(camposPrecoSql('p.'), /AS preco, CASE WHEN .* THEN p\.preco ELSE NULL END AS preco_original$/);
});

test('validação da promoção', () => {
    assert.equal(validarProduto({ ...base, preco_promocional: '79.90' }), null);
    assert.equal(validarProduto({ ...base, preco_promocional: '79.90', promocao_ate: '2026-12-31' }), null);
    assert.equal(validarProduto({ ...base, preco_promocional: '', promocao_ate: '' }), null, 'sem promoção');
    assert.match(validarProduto({ ...base, preco_promocional: '100.00' }), /menor que o preço normal/);
    assert.match(validarProduto({ ...base, preco_promocional: '120' }), /menor que o preço normal/);
    for (const valor of ['0', '-5', 'abc', '9.999']) {
        assert.match(validarProduto({ ...base, preco_promocional: valor }), /preço promocional maior que zero/, valor);
    }
    assert.match(validarProduto({ ...base, promocao_ate: '2026-12-31' }), /Informe o preço promocional/);
    for (const data of ['31/12/2026', '2026-02-30', 'amanhã']) {
        assert.match(validarProduto({ ...base, preco_promocional: '50', promocao_ate: data }), /data válida/, data);
    }
    // A edição sem estoque ainda confere a promoção.
    assert.match(validarProduto({ nome: 'Ração', preco: 10, preco_promocional: 12 }, { exigirEstoque: false, exigirCategoria: false }), /menor/);
});

test('promoção para gravar: ausente mantém, vazia tira, preenchida grava', () => {
    assert.deepEqual(promocaoParaGravar({}), {});
    assert.deepEqual(promocaoParaGravar({ preco_promocional: '', promocao_ate: '2026-12-31' }), { preco_promocional: null, promocao_ate: null });
    assert.deepEqual(promocaoParaGravar({ preco_promocional: '79.90', promocao_ate: '' }), { preco_promocional: 79.9, promocao_ate: null });
    assert.deepEqual(promocaoParaGravar({ preco_promocional: 50, promocao_ate: '2026-12-31' }), { preco_promocional: 50, promocao_ate: '2026-12-31' });
});

test('cadastro e edição gravam a promoção; edição sem os campos mantém a atual', async (t) => {
    const consultas = simularBanco(t, db, [
        [/^\s*INSERT INTO produtos/, { insertId: 9 }],
        [/^\s*UPDATE produtos/, { affectedRows: 1 }],
        [/FROM categorias_produto/, [{ id: 4 }]],
        [/FROM produtos/, [{ produto_id: 1, loja_id: 2, ativo: 1 }]]
    ]);

    await comServidor('/produtos', produtosRoutes, async (b) => {
        assert.equal((await pedir(b, 'POST', '/produtos', USUARIOS.lojista, { ...base, preco_promocional: '79.90', promocao_ate: '2026-12-31' })).status, 201);
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...base, ativo: 1, preco_promocional: '' })).status, 200);
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { nome: 'Ração', preco: '100.00', ativo: 0 })).status, 200);
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...base, preco_promocional: '150' })).status, 400);
    });

    const [insert] = consultas.filter((c) => /^INSERT INTO produtos/.test(c.sql));
    assert.deepEqual(insert.values.slice(0, 5), ['Ração', undefined, '100.00', 79.9, '2026-12-31']);

    const [tira, mantem] = consultas.filter((c) => /^UPDATE produtos/.test(c.sql));
    assert.match(tira.sql, /preco_promocional = \?, promocao_ate = \?, estoque = \?, categoria_id = \?/);
    assert.deepEqual(tira.values, ['Ração', undefined, '100.00', null, null, 3, 4, 'Golden', 15, 'kg', '{"especies":["Cachorro"]}', 1, '1']);
    assert.doesNotMatch(mantem.sql, /preco_promocional|promocao_ate|estoque/);
});

test('vitrines devolvem o preço de hoje e o preço original da promoção', async (t) => {
    const consultas = simularBanco(t, db, [
        [/COUNT\(\*\) AS total/, [{ total: 0 }]],
        [/./, []]
    ]);

    await chamar((fim) => produtosModel.getPaginados(1, 12, {}, fim));
    await chamar((fim) => produtosModel.getAtivosByLojaId(9, fim));
    await chamar((fim) => produtosModel.getById(5, fim));
    await chamar((fim) => feedModel.listar({ coordenadas: null, semente: 20261204, pagina: 1, limite: 12 }, fim));
    await chamar((fim) => geolocalizacaoModel.buscarProdutos(-23.5, -46.6, 1, 12, fim));
    await chamar((fim) => buscaModel.buscar('ração', fim));

    const comLista = consultas.filter((c) => /FROM produtos p/.test(c.sql) && !/COUNT\(\*\) AS total/.test(c.sql));
    assert.ok(comLista.length >= 6, `consultas: ${comLista.length}`);
    for (const consulta of comLista) {
        assert.match(consulta.sql, /THEN p\.preco_promocional ELSE p\.preco END AS preco/, consulta.sql.slice(0, 100));
        assert.match(consulta.sql, /AS preco_original/, consulta.sql.slice(0, 100));
    }
});

test('checkout cobra o preço de hoje (o promocional enquanto vale)', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '../Services/pedidoCheckoutService.js'), 'utf8');
    assert.match(fonte, /SELECT id, nome, \$\{precoVigenteSql\(\)\} AS preco, estoque/);
});
