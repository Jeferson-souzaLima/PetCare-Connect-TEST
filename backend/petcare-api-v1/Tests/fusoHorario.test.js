const assert = require('node:assert/strict');
const test = require('node:test');
const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

const db = require('../db');
const agendaRoutes = require('../Routes/agendaLojista');
const agendamentosRoutes = require('../Routes/agendamentos');
const relatoriosRoutes = require('../Routes/relatorios');
const { agoraNoHorarioDasLojas, adicionarDias } = require('../utils/dataLocal');

/*
 * API e banco no horário de Brasília (Config/fuso.js): datas sem fuso, como as
 * dos agendamentos, são lidas como Brasília, e "hoje" não vira amanhã às 21h.
 */

test('o processo da API roda no horário de Brasília', () => {
    assert.equal(process.env.TZ, 'America/Sao_Paulo');
    // 09:30 em Brasília é 12:30 em UTC: o horário gravado não volta 3 horas.
    assert.equal(new Date('2026-11-30T09:30:00').toISOString(), '2026-11-30T12:30:00.000Z');
});

// Loja 2 abre todos os dias das 00:00 às 23:59, de 30 em 30 minutos, sem agendamentos.
// O serviço dura 30 min: 23:30 não cabe (terminaria depois das 23:59), então são 47 horários.
function agendaAbertaODiaTodo(t) {
    return simularBanco(t, db, [
        [/FROM servicos WHERE id = \?/, [{ id: 50, loja_id: 2, ativo: 1, duracao_min: 30 }]],
        [/FROM agenda_config/, [{ loja_id: 2, capacidade_por_horario: 1, intervalo_minutos: 30, dias_limite_agendamento: 30 }]],
        [/FROM agenda_disponibilidade/, [{ hora_inicio: '00:00:00', hora_fim: '23:59:00', intervalo_inicio: null, intervalo_fim: null }]],
        [/FROM agenda_bloqueios/, []],
        [/FROM agendamentos/, []]
    ]);
}

const horarios = (data) => comServidor('/agenda-lojista', agendaRoutes, (b) =>
    pedir(b, 'GET', `/agenda-lojista/horarios?servico_id=50&data=${data}`, USUARIOS.cliente));

test('horários: dia que já passou não oferece nenhum horário', async (t) => {
    agendaAbertaODiaTodo(t);
    const { data: hoje } = agoraNoHorarioDasLojas();
    const r = await horarios(adicionarDias(hoje, -1));
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, []);
});

test('horários: hoje só oferece os que ainda não começaram; amanhã oferece o dia todo', async (t) => {
    agendaAbertaODiaTodo(t);
    const { data: hoje, dataHora } = agoraNoHorarioDasLojas();
    const agora = dataHora.slice(11, 16);

    const deHoje = await horarios(hoje);
    assert.equal(deHoje.status, 200);
    assert.ok(deHoje.body.every((hora) => hora > agora), `${agora}: ${deHoje.body.join(', ')}`);

    const deAmanha = await horarios(adicionarDias(hoje, 1));
    assert.equal(deAmanha.body.length, 47);
    assert.equal(deAmanha.body[0], '00:00');
});

test('horários: só até o limite de antecedência da loja (30 dias), como no agendamento', async (t) => {
    agendaAbertaODiaTodo(t);
    const { data: hoje, dataHora } = agoraNoHorarioDasLojas();
    const agora = dataHora.slice(11, 16);

    assert.deepEqual((await horarios(adicionarDias(hoje, 31))).body, []);
    const ultimoDia = await horarios(adicionarDias(hoje, 30));
    assert.ok(ultimoDia.body.every((hora) => hora <= agora), `${agora}: ${ultimoDia.body.join(', ')}`);
    assert.equal((await horarios(adicionarDias(hoje, 29))).body.length, 47);
});

test('horários: data em formato inválido dá 400', async (t) => {
    agendaAbertaODiaTodo(t);
    assert.equal((await horarios('30/11/2026')).status, 400);
});

test('datas com agendamento confirmado: devolve "AAAA-MM-DD" e a consulta é válida com DISTINCT', async (t) => {
    const consultas = simularBanco(t, db, [
        [/FROM agendamentos/, [{ data: '2026-11-30' }]]
    ]);
    const r = await comServidor('/agendamentos', agendamentosRoutes, (b) =>
        pedir(b, 'GET', '/agendamentos/lojista/datas-confirmadas?data_inicial=2026-11-01&data_final=2026-12-01', USUARIOS.lojista));
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, [{ data: '2026-11-30' }]);
    // ORDER BY por coluna fora do SELECT DISTINCT o MySQL recusa (erro 3065).
    assert.match(consultas[0].sql, /SELECT DISTINCT DATE_FORMAT\(data_inicio, '%Y-%m-%d'\) AS data .* ORDER BY data ASC/);
    assert.deepEqual(consultas[0].values, [2, '2026-11-01 00:00:00', '2026-12-01 00:00:00']);
});

test('agenda do lojista traz o telefone do cliente cadastrado (ou o do cliente de balcão)', async (t) => {
    const consultas = simularBanco(t, db, [
        [/FROM lojas WHERE usuario_id = \?/, [{ id: 2 }]],
        [/FROM agendamentos a/, [{ id: 1, cliente_telefone: '11999990000' }]]
    ]);
    const r = await comServidor('/agendamentos', agendamentosRoutes, (b) =>
        pedir(b, 'GET', '/agendamentos/lojista?data=2026-11-30', USUARIOS.lojista));
    assert.equal(r.status, 200);
    assert.equal(r.body[0].cliente_telefone, '11999990000');
    assert.match(consultas[1].sql, /COALESCE\(u\.telefone, a\.cliente_telefone_externo\) AS cliente_telefone/);
});

test('relatório sem período usa o mês atual até hoje, no horário de Brasília', async (t) => {
    simularBanco(t, db, [
        [/COUNT\(\*\) AS total/, [{ total: 0 }]],
        [/GROUP BY status/, []],
        [/GROUP BY s\.id/, []],
        [/GROUP BY ip\.item_id/, []],
        [/AS devolvido_total/, [{ devolucoes: 0, devolvido_total: 0 }]],
        [/ORDER BY pg\.updated_at DESC/, []],
        [/AS receita_total/, [{ receita_total: 0, receita_produtos: 0, receita_servicos: 0, comissao_total: 0, tarifa_total: 0, pedidos_pagos: 0, agendamentos_pagos: 0 }]]
    ]);
    const { data: hoje } = agoraNoHorarioDasLojas();
    const r = await comServidor('/relatorios', relatoriosRoutes, (b) => pedir(b, 'GET', '/relatorios', USUARIOS.lojista));
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.periodo, { data_inicial: `${hoje.slice(0, 8)}01`, data_final: hoje });
});
