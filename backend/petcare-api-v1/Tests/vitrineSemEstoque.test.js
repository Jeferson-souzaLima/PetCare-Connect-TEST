const assert = require('node:assert/strict');
const test = require('node:test');

const { simularBanco } = require('./apoioAcesso');

const db = require('../db');
const produtosModel = require('../Models/produtosModel');
const feedModel = require('../Models/feedModel');
const geolocalizacaoModel = require('../Models/geolocalizacaoModel');
const buscaModel = require('../Models/buscaModel');
const { produtoNaVitrineSql } = require('../utils/vitrineProduto');

const NA_VITRINE = /\(p\.ativo = 1 AND p\.estoque > 0\)/;
const consultasDeProdutos = (consultas) => consultas.filter((c) => /FROM produtos p/.test(c.sql));
const chamar = (fn) => new Promise((resolve) => fn(() => resolve()));

test('produto na vitrine: ativo e com estoque', () => {
    assert.equal(produtoNaVitrineSql('p.'), '(p.ativo = 1 AND p.estoque > 0)');
});

test('produto sem estoque fica fora de todas as vitrines do cliente', async (t) => {
    const consultas = simularBanco(t, db, [
        [/COUNT\(\*\) AS total/, [{ total: 0 }]],
        [/./, []]
    ]);

    await chamar((fim) => produtosModel.getPaginados(1, 12, {}, fim));
    await chamar((fim) => produtosModel.getAtivosByLojaId(9, fim));
    await chamar((fim) => feedModel.listar({ coordenadas: null, semente: 20261204, pagina: 1, limite: 12 }, fim));
    await chamar((fim) => geolocalizacaoModel.buscarProdutos(-23.5, -46.6, 1, 12, fim));
    await chamar((fim) => buscaModel.buscar('ração', fim));

    const doCatalogo = consultasDeProdutos(consultas);
    assert.ok(doCatalogo.length >= 6, `consultas de produtos: ${doCatalogo.length}`);
    for (const consulta of doCatalogo) {
        assert.match(consulta.sql, NA_VITRINE, consulta.sql.slice(0, 120));
    }
});
