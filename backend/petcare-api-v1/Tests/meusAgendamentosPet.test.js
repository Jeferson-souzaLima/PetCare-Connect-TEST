const assert = require('node:assert/strict');
const test = require('node:test');
const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

const db = require('../db');
const agendamentosRoutes = require('../Routes/agendamentos');

test('GET /agendamentos/meus traz a foto e a espécie do pet, só entre os pets do próprio cliente', async (t) => {
    const consultas = simularBanco(t, db, [[/FROM agendamentos a/, [
        { id: 82, pet_nome: 'Felina', status: 'confirmado', pet_imagem: 'pets/felina.webp', pet_especie: 'Gato' }
    ]]]);
    const r = await comServidor('/agendamentos', agendamentosRoutes, (b) => pedir(b, 'GET', '/agendamentos/meus', USUARIOS.cliente));

    assert.equal(r.status, 200);
    assert.equal(r.body[0].pet_imagem, 'pets/felina.webp');
    assert.equal(r.body[0].pet_especie, 'Gato');
    // O pet é procurado pelo nome, mas só entre os do dono do agendamento.
    assert.match(consultas[0].sql, /p2\.usuario_id = a\.cliente_id AND p2\.nome = a\.pet_nome/);
    assert.deepEqual(consultas[0].values, [USUARIOS.cliente.id]);
});
