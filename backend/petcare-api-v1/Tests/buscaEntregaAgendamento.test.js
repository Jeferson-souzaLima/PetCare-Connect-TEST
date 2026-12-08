const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const test = require('node:test');
const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

process.env.MP_TOKEN_KEY = process.env.MP_TOKEN_KEY || crypto.randomBytes(32).toString('base64');
process.env.MP_WEBHOOK_URL = 'https://api.exemplo.com/pagamentos/webhook';

const { Preference } = require('mercadopago');
const db = require('../db');
const { cifrar } = require('../utils/criptografiaToken');
const { agoraNoHorarioDasLojas, adicionarDias } = require('../utils/dataLocal');
const geocoding = require('../Services/geocodingService');
const rotas = require('../Services/rotasService');
const agendamentosRoutes = require('../Routes/agendamentos');
const pagamentosRoutes = require('../Routes/pagamentos');

/*
 * Busca e entrega no agendamento: o valor é calculado pela API (taxa fixa +
 * por km da rota, até a distância máxima da loja), gravado no agendamento e cobrado junto com
 * o serviço; a comissão continua só sobre o serviço.
 */
const LOJA = { id: 4, ativo: 1, entrega_ativa: 1, latitude: -23.55, longitude: -46.63, raio_entrega_km: 10, taxa_entrega_fixa: '5.00', taxa_entrega_por_km: '2.00' };
const CONTA_MP = () => ({ loja_id: 4, access_token_cifrado: cifrar('APP_USR-loja-4'), refresh_token_cifrado: cifrar('TG'), token_expira_em: new Date(Date.now() + 90 * 86400000) });

const ENDERECO = { cep: '01001-000', logradouro: 'Rua das Flores', numero: '10', complemento: 'apto 2', bairro: 'Centro', cidade: 'São Paulo', uf: 'SP' };

function banco(t, loja = LOJA, km = 3) {
    t.mock.method(geocoding, 'localizarEndereco', async () => ({ latitude: -23.56, longitude: -46.64, precisao: 'rua' }));
    t.mock.method(rotas, 'distanciaDeCarro', async () => ({ km, estimada: false }));
    return simularBanco(t, db, [
        [/l\.ativo = 1 WHERE s\.id = \?/, [{ id: 50, loja_id: 4, ativo: 1, duracao_min: 30 }]],
        [/FROM lojas_mercadopago/, () => [CONTA_MP()]],
        [/SELECT \* FROM lojas WHERE id = \? AND ativo = 1/, [loja]],
        [/FROM agenda_config/, [{ loja_id: 4, capacidade_por_horario: 1, intervalo_minutos: 30, dias_limite_agendamento: 30, trabalha_24h: 1 }]],
        [/FROM agenda_bloqueios/, [{ total: 0 }]],
        [/COUNT\(\*\) AS total/, [{ total: 0 }]],
        [/^\s*INSERT INTO agendamentos/, { insertId: 99 }]
    ]);
}

const amanhaAsDez = () => `${adicionarDias(agoraNoHorarioDasLojas().data, 1)}T10:00:00`;
const corpo = (extra) => ({ servico_id: 50, pet_nome: 'Mia', data_inicio: amanhaAsDez(), ...extra });
const agendar = (dados) => comServidor('/agendamentos', agendamentosRoutes, (b) => pedir(b, 'POST', '/agendamentos', USUARIOS.cliente, dados));
const insert = (consultas) => consultas.find((c) => /^INSERT INTO agendamentos/.test(c.sql));

test('busca e entrega: o valor vem da API (taxa da loja), não do site, e vai para o agendamento', async (t) => {
    const consultas = banco(t);
    const r = await agendar(corpo({
        busca_entrega: true, endereco: ENDERECO, frete_confirmado: 11,
        latitude: -23.55, longitude: -46.63, endereco_busca: 'Outro lugar', valor_busca_entrega: 0.01
    }));
    assert.equal(r.status, 201);
    // As cinco últimas colunas: busca_entrega, valor, endereço, latitude e longitude.
    assert.deepEqual(insert(consultas).values.slice(-5), [1, 11, 'Rua das Flores, 10 - apto 2 - Centro, São Paulo/SP, CEP 01001000', -23.56, -46.64]);
});

test('sem busca e entrega o agendamento grava 0 e nenhum endereço', async (t) => {
    const consultas = banco(t);
    const r = await agendar(corpo({ latitude: -23.55, longitude: -46.63 }));
    assert.equal(r.status, 201);
    assert.deepEqual(insert(consultas).values.slice(-5), [0, 0, null, null, null]);
});

test('busca e entrega longe demais, sem endereço, com valor mudado ou em loja sem entrega: recusa sem gravar', async (t) => {
    const valido = { endereco: ENDERECO, frete_confirmado: 11 };
    for (const [loja, km, extra, status, mensagem] of [
        [LOJA, 12, valido, 400, /fora da área de entrega/],
        [LOJA, 3, {}, 400, /CEP/],
        [LOJA, 3, { ...valido, frete_confirmado: 5 }, 409, /mudou para/],
        [{ ...LOJA, entrega_ativa: 0 }, 3, valido, 400, /não possui entrega/]
    ]) {
        await t.test(String(mensagem), async (st) => {
            const consultas = banco(st, loja, km);
            const r = await agendar(corpo({ busca_entrega: true, ...extra }));
            assert.equal(r.status, status);
            assert.match(r.body.mensagem, mensagem);
            assert.equal(insert(consultas), undefined);
        });
    }
});

test('pagamento: serviço + busca e entrega no total, comissão de 10% só sobre o serviço', async (t) => {
    simularBanco(t, db, [
        [/FROM agendamentos a/, [{
            id: 3, cliente_id: USUARIOS.cliente.id, servico_id: 7, loja_id: 4, status: 'aguardando_pagamento',
            created_at: new Date(), servico_nome: 'Banho', valor: '80.00', valor_busca_entrega: '12.50'
        }]],
        [/FROM lojas_mercadopago/, () => [CONTA_MP()]],
        [/UPDATE pagamentos\s+SET status = 'cancelado'/, { affectedRows: 0 }],
        [/INSERT INTO pagamentos/, { insertId: 70 }],
        [/SET gateway_preference_id/, { affectedRows: 1 }]
    ]);
    const criar = t.mock.method(Preference.prototype, 'create', async () => ({ id: 'pref', init_point: 'https://mp/ag' }));

    const r = await comServidor('/pagamentos', pagamentosRoutes, (b) => pedir(b, 'POST', '/pagamentos/agendamento/3', USUARIOS.cliente));
    assert.equal(r.status, 201);
    assert.equal(r.body.valor, 92.5);

    const preferencia = criar.mock.calls[0].arguments[0].body;
    assert.equal(preferencia.marketplace_fee, 8);
    assert.deepEqual(preferencia.items.map((i) => [i.title, i.unit_price]), [['Banho', 80], ['Busca e entrega do pet', 12.5]]);
});
