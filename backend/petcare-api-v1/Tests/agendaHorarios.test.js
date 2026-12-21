const assert = require('node:assert/strict');
const test = require('node:test');
const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

const db = require('../db');
const agendaLojistaRoutes = require('../Routes/agendaLojista');
const { agoraNoHorarioDasLojas, adicionarDias } = require('../utils/dataLocal');
const { cabeNoExpediente, dataValida, validarConfigAgenda } = require('../utils/agendaHorarios');

// Expediente 08:00–18:00 com almoço 12:00–13:00, como o MySQL devolve (HH:MM:SS).
const EXPEDIENTE = { hora_inicio: '08:00:00', hora_fim: '18:00:00', intervalo_inicio: '12:00:00', intervalo_fim: '13:00:00' };
const CONFIG = { loja_id: 2, intervalo_minutos: 30, capacidade_por_horario: 1, dias_limite_agendamento: 30, trabalha_24h: 0 };
const dia = () => adicionarDias(agoraNoHorarioDasLojas().data, 3);

function banco(t, { config = CONFIG, agendamentos = [] } = {}) {
    return simularBanco(t, db, [
        [/FROM servicos/, [{ id: 5, loja_id: 2, ativo: 1, duracao_min: 110 }]],
        [/FROM agenda_config/, config ? [config] : []],
        [/FROM agenda_disponibilidade/, [EXPEDIENTE]],
        [/FROM agenda_bloqueios/, []],
        [/FROM agendamentos/, agendamentos],
        [/agenda_config/, { affectedRows: 1, insertId: 1 }]
    ]);
}

const horarios = (data) => comServidor('/agenda-lojista', agendaLojistaRoutes, (b) =>
    pedir(b, 'GET', `/agenda-lojista/horarios?servico_id=5&data=${data}`, USUARIOS.cliente));

test('data inexistente (32/12) é recusada com 400, sem consultar o banco', async (t) => {
    const consultas = banco(t);
    const r = await horarios('2026-12-32');
    assert.equal(r.status, 400);
    assert.equal(consultas.length, 0);
});

test('lista só horários em que o serviço cabe inteiro (duração, almoço, fim do dia e agendamento existente)', async (t) => {
    const data = dia();
    banco(t, { agendamentos: [{ data_inicio: new Date(`${data}T10:00`), data_fim: new Date(`${data}T11:50`) }] });
    const r = await horarios(data);
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, ['08:00', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00']);
});

test('configuração antiga com intervalo 0 não trava a API: devolve lista vazia', async (t) => {
    banco(t, { config: { ...CONFIG, intervalo_minutos: 0 } });
    const r = await horarios(dia());
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, []);
});

for (const intervalo of [0, null, -30, 2.5, 'abc', 1000]) {
    test(`POST /config recusa intervalo_minutos = ${JSON.stringify(intervalo)} (400, nada gravado)`, async (t) => {
        const consultas = banco(t);
        const r = await comServidor('/agenda-lojista', agendaLojistaRoutes, (b) =>
            pedir(b, 'POST', '/agenda-lojista/config', USUARIOS.lojista,
                { capacidade_por_horario: 1, dias_limite_agendamento: 30, intervalo_minutos: intervalo, trabalha_24h: false }));
        assert.equal(r.status, 400);
        assert.equal(consultas.some((c) => /agenda_config/.test(c.sql)), false);
    });
}

test('validarConfigAgenda aceita o que a tela envia e normaliza trabalha_24h', () => {
    assert.deepEqual(
        validarConfigAgenda({ capacidade_por_horario: 2, dias_limite_agendamento: 30, intervalo_minutos: 30, trabalha_24h: false }).dados,
        { capacidade_por_horario: 2, dias_limite_agendamento: 30, intervalo_minutos: 30, trabalha_24h: 0 }
    );
});

test('cabeNoExpediente: primeiro horário do dia vale, mesmo com o banco em HH:MM:SS', () => {
    assert.equal(cabeNoExpediente(EXPEDIENTE, 30, 8 * 60, 30), true);
    assert.equal(cabeNoExpediente(EXPEDIENTE, 30, 11 * 60 + 30, 60), false, 'atravessa o almoço');
    assert.equal(cabeNoExpediente(EXPEDIENTE, 30, 17 * 60 + 30, 60), false, 'passa do fim do expediente');
    assert.equal(cabeNoExpediente(EXPEDIENTE, 30, 8 * 60 + 15, 30), false, 'fora da grade');
});

test('dataValida recusa datas que não existem', () => {
    assert.equal(dataValida('2026-02-28'), true);
    assert.equal(dataValida('2026-02-30'), false);
    assert.equal(dataValida('2026-12-32'), false);
    assert.equal(dataValida('2026-1-05'), false);
});
