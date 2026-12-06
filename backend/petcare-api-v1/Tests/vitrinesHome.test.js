const assert = require('node:assert/strict');
const test = require('node:test');

const { comServidor, pedir, simularBanco } = require('./apoioAcesso');

const db = require('../db');
const vitrinesRoutes = require('../Routes/vitrines');
const maisVendidos = require('../Services/maisVendidosService');

const LINHA = { id: 40, nome: 'Ração', preco: '49.90', preco_original: null, estoque: 3, loja_id: 8, loja_nome: 'Pet A', loja_logo: 'a.webp', unidades: 5, distancia: 1.234, rodada: 1, imagem: 'p40.webp' };

test('Destaques da Semana: vendidos em 7 dias primeiro e o resto em rodízio entre as lojas', async (t) => {
    maisVendidos.limparCache();
    const consultas = simularBanco(t, db, [
        [/ROW_NUMBER\(\) OVER \(PARTITION BY pe\.loja_id/, []],
        [/WITH vendas AS/, [LINHA]]
    ]);

    await comServidor('/vitrines', vitrinesRoutes, async (base) => {
        const r = await pedir(base, 'GET', '/vitrines/destaques-semana?latitude=-23.5&longitude=-46.6');
        assert.equal(r.status, 200);
        assert.deepEqual(r.body[0], {
            tipo: 'produto', id: 40, nome: 'Ração', preco: '49.90', preco_original: null, estoque: 3, distancia: 1.2,
            imagens: [{ caminho: 'p40.webp', principal: 1 }], loja: { id: 8, nome: 'Pet A', logo: 'a.webp' }, mais_vendido: false
        });
        assert.equal((await pedir(base, 'GET', '/vitrines/destaques-semana?latitude=x&longitude=1')).status, 400);
    });

    const vitrine = consultas.find((c) => /WITH vendas AS/.test(c.sql));
    assert.match(vitrine.sql, /pe\.data_pedido >= NOW\(\) - INTERVAL \? DAY/);
    assert.match(vitrine.sql, /\(p\.ativo = 1 AND p\.estoque > 0\) AND l\.ativo = 1 ORDER BY/, 'só produto na vitrine, sem exigir venda');
    assert.match(vitrine.sql, /PARTITION BY l\.id/, 'rodízio entre as lojas');
    assert.match(vitrine.sql, /ORDER BY \(unidades > 0\) DESC, unidades DESC, rodada/);
    assert.equal(vitrine.values[1], 7, '7 dias');
});

test('Mais pedidos: só produtos com vendas em 30 dias', async (t) => {
    maisVendidos.limparCache();
    const consultas = simularBanco(t, db, [
        [/ROW_NUMBER\(\) OVER \(PARTITION BY pe\.loja_id/, [{ item_id: 40 }]],
        [/WITH vendas AS/, [LINHA]]
    ]);
    await comServidor('/vitrines', vitrinesRoutes, async (base) => {
        const r = await pedir(base, 'GET', '/vitrines/mais-pedidos');
        assert.equal(r.status, 200);
        assert.equal(r.body[0].mais_vendido, true);
    });
    const vitrine = consultas.find((c) => /WITH vendas AS/.test(c.sql));
    assert.match(vitrine.sql, /AND v\.unidades > 0/);
    assert.equal(vitrine.values[1], 30);
    assert.deepEqual(vitrine.values[0], ['pago', 'em_preparo', 'pronto_para_retirada', 'em_entrega', 'entregue']);
});

test('Mais agendados: serviços com agendamentos realizados em 30 dias, de serviço e loja ativos', async (t) => {
    const consultas = simularBanco(t, db, [[/WITH agendados AS/, [
        { id: 12, nome: 'Banho', preco: '50.00', duracao_min: 60, loja_id: 9, loja_nome: 'Pet B', loja_imagem: null, agendamentos: '4' }
    ]]]);
    await comServidor('/vitrines', vitrinesRoutes, async (base) => {
        const r = await pedir(base, 'GET', '/vitrines/mais-agendados');
        assert.equal(r.status, 200);
        assert.deepEqual(r.body[0], { tipo: 'servico', id: 12, nome: 'Banho', preco: '50.00', duracao_min: 60, loja_id: 9, loja_nome: 'Pet B', loja_imagem: null, agendamentos: 4 });
    });
    const [consulta] = consultas;
    assert.match(consulta.sql, /a\.created_at >= NOW\(\) - INTERVAL 30 DAY/);
    assert.match(consulta.sql, /WHERE s\.ativo = 1 AND l\.ativo = 1/);
    assert.deepEqual(consulta.values[0], ['confirmado', 'em_atendimento', 'concluido']);
});
