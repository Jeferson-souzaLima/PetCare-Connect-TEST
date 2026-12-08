const assert = require('node:assert/strict');
const test = require('node:test');

const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

const db = require('../db');
const impulsionamentosRoutes = require('../Routes/impulsionamentos');
const MercadoPagoService = require('../Services/mercadoPagoService');
const MercadoPagoOAuthService = require('../Services/mercadoPagoOAuthService');
const ImpulsionamentosModel = require('../Models/impulsionamentosModel');
const impulsionamento = require('../Services/impulsionamentoService');
const { processarNotificacaoPagamento } = require('../Services/pagamentoStatusService');

test.beforeEach(() => { process.env.IMPULSIONAMENTO_A_VENDA = 'true'; });
test.after(() => { delete process.env.IMPULSIONAMENTO_A_VENDA; });

const silenciar = (t) => { for (const metodo of ['log', 'warn', 'error']) t.mock.method(console, metodo, () => {}); };
const PLANO = { id: 1, nome: '7 dias', dias: 7, preco: '19.90' };

const PRODUTO = { id: 8, nome: 'Ração', ativo: 1, estoque: 4, loja_ativa: 1 };

function bancoDaCompra(t, { servico = { id: 5, nome: 'Banho', ativo: 1, loja_ativa: 1 }, produto = PRODUTO } = {}) {
    return simularBanco(t, db, [
        [/FROM planos_impulsionamento WHERE id = \?/, (v) => (Number(v[0]) === 1 ? [PLANO] : [])],
        [/FROM servicos s INNER JOIN lojas l/, (v) => (servico && Number(v[0]) === servico.id && v[1] === USUARIOS.lojista.loja_id ? [servico] : [])],
        [/FROM produtos p INNER JOIN lojas l/, (v) => (produto && Number(v[0]) === produto.id && v[1] === USUARIOS.lojista.loja_id ? [produto] : [])],
        [/^\s*INSERT INTO impulsionamentos/, { insertId: 31 }],
        [/UPDATE impulsionamentos SET status = 'recusado'/, { affectedRows: 1 }]
    ]);
}

test('rotas do lojista recusam visitante e cliente; vigentes é pública', async (t) => {
    simularBanco(t, db, [[/FROM impulsionamentos i/, []]]);
    await comServidor('/impulsionamentos', impulsionamentosRoutes, async (base) => {
        assert.equal((await pedir(base, 'GET', '/impulsionamentos/planos')).status, 401);
        assert.equal((await pedir(base, 'POST', '/impulsionamentos', USUARIOS.cliente, { servico_id: 5, plano_id: 1 })).status, 403);
        assert.equal((await pedir(base, 'GET', '/impulsionamentos/vigentes')).status, 200);
    });
});

test('compra: cobrança na conta da PetCare (sem token de loja e sem comissão), com o valor do plano', async (t) => {
    const consultas = bancoDaCompra(t);
    let preferencia;
    t.mock.method(MercadoPagoService, 'criarPreferencia', async (dados) => {
        preferencia = dados;
        return { id: 'pref-1', init_point: 'https://mp.test/checkout' };
    });

    await comServidor('/impulsionamentos', impulsionamentosRoutes, async (base) => {
        const r = await pedir(base, 'POST', '/impulsionamentos', USUARIOS.lojista, { servico_id: 5, plano_id: 1 });
        assert.equal(r.status, 201);
        assert.equal(r.body.checkout_url, 'https://mp.test/checkout');
    });

    assert.equal(preferencia.accessToken, undefined, 'conta da plataforma');
    assert.equal(preferencia.marketplaceFee, undefined);
    assert.equal(preferencia.referenciaExterna, 'impulsionamento:31');
    assert.equal(preferencia.itens[0].unit_price, 19.9);
    assert.equal(preferencia.retorno, '/lojista/servicos');

    const insert = consultas.find((c) => /^INSERT INTO impulsionamentos/.test(c.sql));
    assert.deepEqual(insert.values, [USUARIOS.lojista.loja_id, 5, null, 1, 7, '19.90']);
});

test('venda fechada ("Em breve"): sem a variável ligada, a API recusa a compra e não cobra', async (t) => {
    for (const valor of [undefined, 'false', '']) {
        t.mock.restoreAll();
        if (valor === undefined) delete process.env.IMPULSIONAMENTO_A_VENDA;
        else process.env.IMPULSIONAMENTO_A_VENDA = valor;
        const consultas = bancoDaCompra(t);
        const cobranca = t.mock.method(MercadoPagoService, 'criarPreferencia', async () => ({}));
        await comServidor('/impulsionamentos', impulsionamentosRoutes, async (base) => {
            for (const item of [{ servico_id: 5 }, { produto_id: 8 }]) {
                const r = await pedir(base, 'POST', '/impulsionamentos', USUARIOS.lojista, { ...item, plano_id: 1 });
                assert.equal(r.status, 403);
                assert.match(r.body.mensagem, /em breve/);
            }
        });
        assert.equal(cobranca.mock.callCount(), 0);
        assert.ok(!consultas.some((c) => /^INSERT/.test(c.sql)));
    }
});

test('compra de produto: mesma cobrança, gravada no produto, e volta para Produtos', async (t) => {
    const consultas = bancoDaCompra(t);
    let preferencia;
    t.mock.method(MercadoPagoService, 'criarPreferencia', async (dados) => {
        preferencia = dados;
        return { id: 'pref-1', init_point: 'https://mp.test/checkout' };
    });
    await comServidor('/impulsionamentos', impulsionamentosRoutes, async (base) => {
        assert.equal((await pedir(base, 'POST', '/impulsionamentos', USUARIOS.lojista, { produto_id: 8, plano_id: 1 })).status, 201);
    });
    assert.equal(preferencia.accessToken, undefined, 'conta da plataforma');
    assert.equal(preferencia.itens[0].title, 'Impulsionamento 7 dias: Ração');
    assert.equal(preferencia.retorno, '/lojista/produtos');
    const insert = consultas.find((c) => /^INSERT INTO impulsionamentos/.test(c.sql));
    assert.deepEqual(insert.values, [USUARIOS.lojista.loja_id, null, 8, 1, 7, '19.90']);
});

test('compra de produto: de outra loja, inativo, sem estoque, loja não aprovada e corpo inválido não cobram', async (t) => {
    const casos = [
        [null, { produto_id: 8, plano_id: 1 }, 404],
        [{ ...PRODUTO, ativo: 0 }, { produto_id: 8, plano_id: 1 }, 400],
        [{ ...PRODUTO, estoque: 0 }, { produto_id: 8, plano_id: 1 }, 400],
        [{ ...PRODUTO, loja_ativa: 0 }, { produto_id: 8, plano_id: 1 }, 400],
        [PRODUTO, { produto_id: 8, servico_id: 5, plano_id: 1 }, 400],
        [PRODUTO, { plano_id: 1 }, 400],
        [PRODUTO, { produto_id: 'abc', plano_id: 1 }, 400]
    ];
    for (const [produto, corpo, status] of casos) {
        t.mock.restoreAll();
        const consultas = bancoDaCompra(t, { produto });
        t.mock.method(MercadoPagoService, 'criarPreferencia', async () => { throw new Error('não deveria cobrar'); });
        await comServidor('/impulsionamentos', impulsionamentosRoutes, async (base) => {
            assert.equal((await pedir(base, 'POST', '/impulsionamentos', USUARIOS.lojista, corpo)).status, status, JSON.stringify([produto, corpo]));
        });
        assert.ok(!consultas.some((c) => /^INSERT/.test(c.sql)));
    }
});

test('compra: serviço de outra loja, serviço inativo, plano inexistente e loja não aprovada', async (t) => {
    t.mock.method(MercadoPagoService, 'criarPreferencia', async () => { throw new Error('não deveria cobrar'); });
    const tentar = async (servico, corpo) => {
        const tt = { mock: t.mock };
        bancoDaCompra(tt, { servico });
        return comServidor('/impulsionamentos', impulsionamentosRoutes, (base) => pedir(base, 'POST', '/impulsionamentos', USUARIOS.lojista, corpo));
    };
    assert.equal((await tentar(null, { servico_id: 5, plano_id: 1 })).status, 404, 'ownership');
    t.mock.restoreAll();
    t.mock.method(MercadoPagoService, 'criarPreferencia', async () => { throw new Error('não deveria cobrar'); });
    assert.equal((await tentar({ id: 5, nome: 'Banho', ativo: 0, loja_ativa: 1 }, { servico_id: 5, plano_id: 1 })).status, 400);
    t.mock.restoreAll();
    t.mock.method(MercadoPagoService, 'criarPreferencia', async () => { throw new Error('não deveria cobrar'); });
    assert.equal((await tentar({ id: 5, nome: 'Banho', ativo: 1, loja_ativa: 0 }, { servico_id: 5, plano_id: 1 })).status, 400);
    t.mock.restoreAll();
    t.mock.method(MercadoPagoService, 'criarPreferencia', async () => { throw new Error('não deveria cobrar'); });
    assert.equal((await tentar(undefined, { servico_id: 5, plano_id: 99 })).status, 400);
});

test('compra: se o Mercado Pago falhar, a tentativa é encerrada e o lojista recebe 502', async (t) => {
    silenciar(t);
    const consultas = bancoDaCompra(t);
    t.mock.method(MercadoPagoService, 'criarPreferencia', async () => { throw Object.assign(new Error('mp fora'), { status: 400 }); });
    await comServidor('/impulsionamentos', impulsionamentosRoutes, async (base) => {
        const r = await pedir(base, 'POST', '/impulsionamentos', USUARIOS.lojista, { servico_id: 5, plano_id: 1 });
        assert.equal(r.status, 502);
    });
    assert.ok(consultas.some((c) => /UPDATE impulsionamentos SET status = 'recusado'/.test(c.sql)));
});

test('ativação: começa agora ou quando o período atual acabar; aviso repetido não estende', async (t) => {
    const consultas = simularBanco(t, db, [
        [/WHERE id = \? AND status IN \('aguardando_pagamento', 'recusado'\) FOR UPDATE/, (v) => (Number(v[0]) === 31 ? [{ id: 31, servico_id: 5, dias: 7 }] : [])],
        [/SELECT MAX\(fim\) AS fim_atual/, [{ fim_atual: '2026-12-20 10:00:00' }]],
        [/^\s*UPDATE impulsionamentos\s+SET status = 'pago'/, { affectedRows: 1 }]
    ]);
    assert.equal(await ImpulsionamentosModel.ativar(31, 999), true);
    assert.equal(await ImpulsionamentosModel.ativar(32, 999), false, 'não aguardava (já pago)');

    const update = consultas.find((c) => /^UPDATE impulsionamentos SET status = 'pago'/.test(c.sql));
    assert.match(update.sql, /inicio = GREATEST\(NOW\(\), COALESCE\(\?, NOW\(\)\)\)/);
    assert.match(update.sql, /\+ INTERVAL dias DAY/);
    assert.deepEqual(update.values, ['999', '2026-12-20 10:00:00', '2026-12-20 10:00:00', 31]);
    assert.ok(consultas.some((c) => c.sql === 'BEGIN') && consultas.some((c) => c.sql === 'COMMIT'));
});

test('ativação de produto soma com o período do mesmo produto', async (t) => {
    const consultas = simularBanco(t, db, [
        [/WHERE id = \? AND status IN/, [{ id: 40, servico_id: null, produto_id: 8, dias: 7 }]],
        [/SELECT MAX\(fim\) AS fim_atual/, [{ fim_atual: null }]],
        [/^\s*UPDATE impulsionamentos\s+SET status = 'pago'/, { affectedRows: 1 }]
    ]);
    assert.equal(await ImpulsionamentosModel.ativar(40, 1), true);
    const soma = consultas.find((c) => /MAX\(fim\)/.test(c.sql));
    assert.match(soma.sql, /WHERE produto_id = \?/);
    assert.deepEqual(soma.values, [8]);
});

test('meus: separa serviços e produtos impulsionados', async (t) => {
    simularBanco(t, db, [
        [/GROUP BY i\.servico_id, i\.produto_id/, [{ servico_id: 5, produto_id: null, ate: 'A' }, { servico_id: null, produto_id: 8, ate: 'B' }]],
        [/LEFT JOIN produtos p ON p\.id = i\.produto_id/, []]
    ]);
    await comServidor('/impulsionamentos', impulsionamentosRoutes, async (base) => {
        const { body } = await pedir(base, 'GET', '/impulsionamentos/meus', USUARIOS.lojista);
        assert.deepEqual(body, { a_venda: true, compras: [], servicos_impulsionados: [{ servico_id: 5, ate: 'A' }], produtos_impulsionados: [{ produto_id: 8, ate: 'B' }] });
    });
});

test('webhook: impulsionamento pago na conta da PetCare com o valor certo é ativado', async (t) => {
    silenciar(t);
    const ativados = [];
    t.mock.method(MercadoPagoOAuthService, 'obterContaPorUsuarioMercadoPago', async () => null);
    t.mock.method(MercadoPagoService, 'buscarPagamento', async (id, token) => {
        assert.equal(token, undefined, 'consulta com o token da plataforma');
        return { id: 777, status: 'approved', transaction_amount: 19.9, external_reference: 'impulsionamento:31' };
    });
    t.mock.method(ImpulsionamentosModel, 'buscarPorId', async () => ({ id: 31, valor: '19.90', status: 'aguardando_pagamento' }));
    t.mock.method(ImpulsionamentosModel, 'ativar', async (id, pagamento) => { ativados.push([id, pagamento]); return true; });

    await processarNotificacaoPagamento({ paymentId: '777', mpUserId: 123 });
    assert.deepEqual(ativados, [[31, 777]]);
});

test('webhook: valor divergente, conta de loja ou recusa não ativam; estorno tira do ar', async (t) => {
    silenciar(t);
    const chamadas = [];
    let pagamento;
    let conta = null;
    t.mock.method(MercadoPagoOAuthService, 'obterContaPorUsuarioMercadoPago', async () => conta);
    t.mock.method(MercadoPagoOAuthService, 'obterAccessTokenDaLoja', async () => 'token-da-loja');
    t.mock.method(MercadoPagoService, 'buscarPagamento', async () => pagamento);
    t.mock.method(ImpulsionamentosModel, 'buscarPorId', async () => ({ id: 31, valor: '19.90' }));
    for (const metodo of ['ativar', 'marcarRecusado', 'marcarEstornado']) {
        t.mock.method(ImpulsionamentosModel, metodo, async (id) => { chamadas.push([metodo, id]); return true; });
    }
    const base = { id: 1, external_reference: 'impulsionamento:31', transaction_amount: 19.9 };

    pagamento = { ...base, status: 'approved', transaction_amount: 1 };
    await processarNotificacaoPagamento({ paymentId: '1' });
    conta = { lojaId: 2 };
    pagamento = { ...base, status: 'approved' };
    await processarNotificacaoPagamento({ paymentId: '1', mpUserId: 55 });
    assert.deepEqual(chamadas, [], 'nem valor errado nem pagamento na conta de loja ativam');

    conta = null;
    pagamento = { ...base, status: 'rejected' };
    await processarNotificacaoPagamento({ paymentId: '1' });
    pagamento = { ...base, status: 'refunded' };
    await processarNotificacaoPagamento({ paymentId: '1' });
    assert.deepEqual(chamadas, [['marcarRecusado', 31], ['marcarEstornado', 31]]);
});

test('vigentes: com localização, mais perto primeiro; só pago, dentro do período, serviço e loja ativos', async (t) => {
    const consultas = simularBanco(t, db, [[/FROM impulsionamentos i/, [
        { id: 5, nome: 'Banho', descricao: null, preco: '50.00', duracao_min: 60, loja_id: 9, loja_nome: 'Pet', loja_imagem: null, distancia: 1.234, impulsionado_ate: '2026-12-20' }
    ]]]);
    await comServidor('/impulsionamentos', impulsionamentosRoutes, async (base) => {
        const r = await pedir(base, 'GET', '/impulsionamentos/vigentes?latitude=-23.5&longitude=-46.6&semente=20261205');
        assert.equal(r.status, 200);
        assert.deepEqual(r.body[0], { id: 5, nome: 'Banho', descricao: null, preco: 50, duracao_min: 60, loja_id: 9, loja_nome: 'Pet', loja_imagem: null, distancia: 1.2, impulsionado_ate: '2026-12-20', patrocinado: true });
        assert.equal((await pedir(base, 'GET', '/impulsionamentos/vigentes?latitude=abc&longitude=1')).status, 400);
    });
    const [consulta] = consultas;
    assert.match(consulta.sql, /i\.status = 'pago' AND NOW\(\) >= i\.inicio AND NOW\(\) < i\.fim AND s\.ativo = 1 AND l\.ativo = 1/);
    assert.match(consulta.sql, /ORDER BY \(distancia IS NULL\), distancia/);
    assert.deepEqual(consulta.values, [-23.5, -46.6, -23.5, 20261205, 10]);
});

test('vigentes de produtos: só com estoque e loja ativa, com o preço de hoje; tipo inválido é recusado', async (t) => {
    const consultas = simularBanco(t, db, [[/FROM impulsionamentos i/, [
        { id: 8, nome: 'Ração', descricao: 'Boa', preco: '50.00', preco_original: '69.70', estoque: 4, loja_id: 9, loja_nome: 'Pet', loja_logo: null, distancia: null, imagem: 'r.webp' }
    ]]]);
    await comServidor('/impulsionamentos', impulsionamentosRoutes, async (base) => {
        const r = await pedir(base, 'GET', '/impulsionamentos/vigentes?tipo=produto');
        assert.equal(r.status, 200);
        assert.deepEqual(r.body[0], {
            tipo: 'produto', id: 8, nome: 'Ração', descricao: 'Boa', preco: '50.00', preco_original: '69.70', estoque: 4, distancia: null,
            imagens: [{ caminho: 'r.webp', principal: 1 }], loja: { id: 9, nome: 'Pet', logo: null }, patrocinado: true
        });
        assert.equal((await pedir(base, 'GET', '/impulsionamentos/vigentes?tipo=loja')).status, 400);
    });
    assert.match(consultas[0].sql, /i\.produto_id = p\.id AND i\.status = 'pago'/);
    assert.match(consultas[0].sql, /p\.ativo = 1 AND p\.estoque > 0\) AND l\.ativo = 1/);
});

test('referência de impulsionamento', () => {
    assert.equal(impulsionamento.ehReferenciaDeImpulsionamento('impulsionamento:31'), true);
    assert.equal(impulsionamento.ehReferenciaDeImpulsionamento('pagamento:31'), false);
    assert.equal(impulsionamento.ehReferenciaDeImpulsionamento(null), false);
});
