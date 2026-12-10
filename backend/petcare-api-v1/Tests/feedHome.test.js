const assert = require('node:assert/strict');
const test = require('node:test');
const { comServidor, pedir, simularBanco } = require('./apoioAcesso');

const db = require('../db');
const feedRoutes = require('../Routes/feed');

const LINHAS = [
    { tipo: 'produto', id: 40, loja_id: 8, nome: 'Ração', preco: '49.90', estoque: 3, duracao_min: null, loja_nome: 'Pet A', loja_imagem: 'a.webp', distancia: 0.04, faixa: 0, total: 3, imagem: 'p40.webp' },
    { tipo: 'servico', id: 5, loja_id: 9, nome: 'Banho', preco: '60.00', estoque: null, duracao_min: 45, loja_nome: 'Pet B', loja_imagem: null, distancia: 12.345, faixa: 3, total: 3, imagem: 's5.webp' }
];

const feed = (rota) => comServidor('/feed', feedRoutes, (b) => pedir(b, 'GET', rota));

test('GET /feed é público e devolve produtos e serviços no formato dos cards', async (t) => {
    simularBanco(t, db, [[/WITH itens AS/, LINHAS]]);
    const r = await feed('/feed?page=1&limit=2&semente=7');
    assert.equal(r.status, 200);
    assert.equal(r.body.semente, 7);
    assert.equal(r.body.temMais, true, '2 de 3 itens: ainda há mais');

    const [produto, servico] = r.body.dados;
    assert.deepEqual(produto.loja, { id: 8, nome: 'Pet A', logo: 'a.webp' });
    assert.deepEqual(produto.imagens, [{ caminho: 'p40.webp', principal: 1 }]);
    assert.equal(produto.perto, true);
    assert.equal(servico.duracao_min, 45);
    assert.equal(servico.loja_nome, 'Pet B');
    assert.equal(servico.distancia, 12.3);
    assert.equal(servico.perto, false, 'além do raio padrão');
    assert.equal(servico.imagem, 's5.webp', 'foto própria do serviço');
});

test('GET /feed sem localização não calcula distância; com localização usa as coordenadas', async (t) => {
    const consultas = simularBanco(t, db, [[/WITH itens AS/, []]]);
    await feed('/feed?semente=7');
    await feed('/feed?latitude=-23.5&longitude=-46.6&semente=7&page=2&limit=10');

    assert.doesNotMatch(consultas[0].sql, /RADIANS/);
    assert.deepEqual(consultas[0].values, [7, 7, 7, 0, 20]);
    assert.deepEqual(consultas[1].values, [-23.5, -46.6, -23.5, 7, 7, 7, 10, 20]);
});

test('GET /feed não expõe coordenadas das lojas e cada rodada limita 1 item por loja', async (t) => {
    const consultas = simularBanco(t, db, [[/WITH itens AS/, LINHAS]]);
    const r = await feed('/feed?latitude=-23.5&longitude=-46.6');
    for (const item of r.body.dados) {
        assert.equal('latitude' in item || 'longitude' in item, false);
    }
    assert.match(consultas[0].sql, /PARTITION BY o\.loja_id/);
    assert.match(consultas[0].sql, /WHERE \(p\.ativo = 1 AND p\.estoque > 0\)/, 'produto sem estoque fica fora do feed');
    assert.match(consultas[0].sql, /WHERE s\.ativo = 1/);
    assert.match(consultas[0].sql, /WHERE l\.ativo = 1/);
});

test('GET /feed sem semente usa a do dia (AAAAMMDD) e a devolve', async (t) => {
    simularBanco(t, db, [[/WITH itens AS/, []]]);
    const r = await feed('/feed');
    assert.equal(r.status, 200);
    assert.match(String(r.body.semente), /^20\d{6}$/);
    assert.equal(r.body.temMais, false);
});

test('GET /feed valida paginação, semente e coordenadas', async (t) => {
    simularBanco(t, db, [[/WITH itens AS/, []]]);
    for (const rota of [
        '/feed?page=0',
        '/feed?page=abc',
        '/feed?limit=51',
        '/feed?limit=1.5',
        '/feed?semente=-1',
        '/feed?latitude=-23.5',
        '/feed?latitude=95&longitude=10',
        '/feed?latitude=x&longitude=y'
    ]) {
        const r = await feed(rota);
        assert.equal(r.status, 400, rota);
    }
});

test('GET /feed responde 500 sem detalhes quando o banco falha', async (t) => {
    t.mock.method(console, 'error', () => {});
    t.mock.method(db, 'query', (sql, values, cb) => cb(new Error('ER_SEGREDO: detalhe interno')));
    const r = await feed('/feed');
    assert.equal(r.status, 500);
    assert.doesNotMatch(JSON.stringify(r.body), /SEGREDO/);
});

test('feed informa se a loja do item entrega (card de loja dos blocos do feed)', async (t) => {
    const feedModel = require('../Models/feedModel');
    const consultas = simularBanco(t, db, [[/WITH itens AS/, [
        { ...LINHAS[0], loja_entrega_ativa: 1 },
        { ...LINHAS[1], loja_entrega_ativa: 0 }
    ]]]);
    const resultado = await new Promise((resolve, reject) => feedModel.listar(
        { coordenadas: null, semente: 20261205, pagina: 1, limite: 2 },
        (erro, dados) => (erro ? reject(erro) : resolve(dados))
    ));
    assert.deepEqual(resultado.dados.map((item) => item.loja_entrega_ativa), [true, false]);
    assert.match(consultas[0].sql, /entrega_ativa = 1 AND l\.latitude IS NOT NULL/);
});
