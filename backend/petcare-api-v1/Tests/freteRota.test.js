const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const test = require('node:test');
const axios = require('axios');
const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

process.env.MP_TOKEN_KEY = process.env.MP_TOKEN_KEY || crypto.randomBytes(32).toString('base64');

const db = require('../db');
const geocoding = require('../Services/geocodingService');
const rotas = require('../Services/rotasService');
const { criarConsultaLimitada } = require('../utils/consultaLimitada');
const { calcularFrete, exigirFreteConfirmado, lerEnderecoEntrega } = require('../Services/freteService');
const { criarPedidoReservado } = require('../Services/pedidoCheckoutService');
const pedidosRoutes = require('../Routes/pedidos');

/*
 * Frete pela rota de carro até o endereço de entrega. Nominatim e OSRM nunca são
 * chamados de verdade aqui: axios.get é substituído em cada teste.
 */
const LOJA = { id: 4, ativo: 1, entrega_ativa: 1, latitude: '-23.5500', longitude: '-46.6300', raio_entrega_km: '10.00', taxa_entrega_fixa: '5.00', taxa_entrega_por_km: '2.00' };
const ENDERECO = { cep: '01310-200', logradouro: ' Rua A ', numero: '10', complemento: '', bairro: 'Centro', cidade: 'São Paulo', uf: 'sp' };
const SP = { city: 'São Paulo', 'ISO3166-2-lvl4': 'BR-SP' };
const rua = (lat, lon, address = {}) => ({ lat: String(lat), lon: String(lon), address: { ...SP, road: 'Rua A', ...address } });
const bairro = (lat, lon) => ({ lat: String(lat), lon: String(lon), addresstype: 'suburb', address: { ...SP, suburb: 'Centro' } });

/** ruas, bairros e reverso: respostas do Nominatim; km: rota do OSRM (ou um erro). */
function simularMapas(t, { ruas = [rua(-23.56, -46.64)], bairros = [], reverso = { address: SP }, km = 4 } = {}) {
    const chamadas = [];
    t.mock.method(axios, 'get', async (url, opcoes) => {
        chamadas.push({ url, ...opcoes });
        if (url.includes('routed-car')) {
            if (km instanceof Error) throw km;
            return { data: { code: 'Ok', routes: [{ distance: km * 1000 }] } };
        }
        if (url.includes('/reverse')) return { data: reverso };
        return { data: opcoes.params.street ? ruas : bairros };
    });
    return chamadas;
}

const bancoDaLoja = (t, loja = LOJA) => simularBanco(t, db, [[/FROM lojas WHERE id = \?/, loja ? [loja] : []]]);
const calcular = (extra) => calcularFrete({ lojaId: 4, endereco: lerEnderecoEntrega(ENDERECO), ...extra });
const silenciar = (t) => t.mock.method(console, 'error', () => {});

test.beforeEach(() => {
    geocoding.limparMemoria();
    rotas.limparMemoria();
});

test('frete: km da rota de carro (não a linha reta) até o endereço, com a consulta identificada', async (t) => {
    bancoDaLoja(t);
    const chamadas = simularMapas(t, { km: 4.2 });
    const r = await calcular();
    assert.equal(r.distancia_km, 4.2);
    assert.equal(r.frete, 13.4);
    assert.equal(r.estimada, false);
    const rota = chamadas.find((c) => c.url.includes('routed-car'));
    assert.match(rota.url, /driving\/-46\.63000,-23\.55000;-46\.64000,-23\.56000$/, 'longitude antes da latitude, da loja ao cliente');
    assert.match(rota.headers['User-Agent'], /PetCare Connect/);
});

test('frete: o mesmo trajeto reaproveita o endereço e a rota já consultados', async (t) => {
    bancoDaLoja(t);
    const chamadas = simularMapas(t);
    await calcular();
    await calcular();
    assert.equal(chamadas.length, 2);
});

test('frete: se a rota falhar, linha reta + 50%, sem registrar o ponto do cliente', async (t) => {
    bancoDaLoja(t);
    const log = silenciar(t);
    simularMapas(t, { km: Object.assign(new Error('timeout'), { code: 'ECONNABORTED', config: { url: 'https://x/-46.64,-23.56' } }) });
    const r = await calcular();
    assert.equal(r.estimada, true);
    assert.ok(Math.abs(r.distancia_km - 1.508 * 1.5) < 0.02, String(r.distancia_km));
    assert.doesNotMatch(JSON.stringify(log.mock.calls.map((c) => c.arguments)), /46\.64/);
});

test('frete: distância máxima da loja vale para a rota; longe em linha reta nem consulta a rota', async (t) => {
    bancoDaLoja(t);
    simularMapas(t, { km: 10.5 });
    await assert.rejects(calcular(), (e) => e.status === 400 && /fica a 10,5 km e a loja entrega até 10 km/.test(e.message));

    t.mock.restoreAll();
    geocoding.limparMemoria();
    bancoDaLoja(t);
    const chamadas = simularMapas(t, { ruas: [rua(-23.9, -46.64)] });
    await assert.rejects(calcular(), /fora da área de entrega/);
    assert.ok(!chamadas.some((c) => c.url.includes('routed-car')));
});

test('endereço: número no mapa, rua pelo CEP ou bairro; outra cidade não serve; homônimas sem pista não são adivinhadas', async (t) => {
    const endereco = lerEnderecoEntrega(ENDERECO);
    const localizar = async (mapas) => {
        t.mock.restoreAll();
        geocoding.limparMemoria();
        simularMapas(t, mapas);
        return geocoding.localizarEndereco(endereco);
    };
    assert.equal((await localizar({ ruas: [rua(-23.56, -46.64, { house_number: '10' })] })).precisao, 'numero');

    const longeComNumero = rua(-23.7, -46.8, { house_number: '10', postcode: '04800-000' });
    const pelaCep = await localizar({ ruas: [longeComNumero, rua(-23.56, -46.64, { postcode: '01310-200' })] });
    assert.deepEqual(pelaCep, { latitude: -23.56, longitude: -46.64, precisao: 'rua' });

    const homonimas = [rua(-23.7, -46.8), rua(-23.5, -46.5)];
    assert.equal((await localizar({ ruas: homonimas, bairros: [bairro(-23.55, -46.63)] })).precisao, 'bairro');
    assert.equal(await localizar({ ruas: homonimas }), null);
    assert.equal(await localizar({ ruas: [rua(-23.5, -46.7, { city: 'Osasco' })] }), null);
});

test('ponto do cliente: ignorado quando a rua é achada (não dá para baratear o frete)', async (t) => {
    bancoDaLoja(t);
    simularMapas(t);
    const r = await calcular({ pontoConfirmado: { latitude: -23.55, longitude: -46.63 } });
    assert.deepEqual([r.local.latitude, r.local.precisao], [-23.56, 'rua']);
});

test('ponto do cliente: sem rua no mapa, 422 pede a localização; só vale na cidade do endereço ou perto do bairro', async (t) => {
    const ponto = { latitude: -23.57, longitude: -46.65 };
    const tentar = async (mapas, pontoConfirmado) => {
        t.mock.restoreAll();
        silenciar(t);
        geocoding.limparMemoria();
        bancoDaLoja(t);
        simularMapas(t, { ruas: [], ...mapas });
        return calcular({ pontoConfirmado });
    };
    await assert.rejects(tentar({}), (e) => e.status === 422);
    assert.equal((await tentar({}, ponto)).local.precisao, 'confirmado');
    await assert.rejects(tentar({ reverso: { address: { ...SP, city: 'Osasco' } } }, ponto), /não fica na cidade/);
    await assert.rejects(tentar({}, { latitude: 'x', longitude: 1 }), /Localização inválida/);
    await assert.rejects(tentar({}, { latitude: null, longitude: null }), /Localização inválida/);

    assert.equal((await tentar({ bairros: [bairro(-23.56, -46.64)] })).local.precisao, 'bairro');
    assert.equal((await tentar({ bairros: [bairro(-23.56, -46.64)] }, ponto)).local.precisao, 'confirmado');
    await assert.rejects(tentar({ bairros: [bairro(-23.7, -46.8)] }, ponto), /longe do bairro/);
});

test('endereço de entrega incompleto, longo demais ou de tipo errado é recusado', () => {
    assert.deepEqual(lerEnderecoEntrega(ENDERECO), { cep: '01310200', logradouro: 'Rua A', numero: '10', complemento: '', bairro: 'Centro', cidade: 'São Paulo', uf: 'SP' });
    for (const dados of [undefined, {}, { ...ENDERECO, cep: '123' }, { ...ENDERECO, numero: ' ' }, { ...ENDERECO, cidade: { $ne: 1 } }, { ...ENDERECO, logradouro: 'a'.repeat(151) }, { ...ENDERECO, uf: 'São' }]) {
        assert.throws(() => lerEnderecoEntrega(dados), (e) => e.status === 400);
    }
});

test('valor confirmado: igual segue; diferente é 409 com o novo valor; ausente pede para atualizar a página', () => {
    assert.doesNotThrow(() => exigirFreteConfirmado(13.4, 13.4));
    assert.doesNotThrow(() => exigirFreteConfirmado(0, 0));
    assert.throws(() => exigirFreteConfirmado(13.4, 5), (e) => e.status === 409 && /13,40/.test(e.message));
    for (const valor of [undefined, null, '13.4', NaN]) {
        assert.throws(() => exigirFreteConfirmado(13.4, valor), (e) => e.status === 400);
    }
});

test('checkout: frete mudado não reserva; confirmado grava o frete calculado e o endereço, com os mapas fora da transação', async (t) => {
    const consultas = simularBanco(t, db, [
        [/FROM lojas WHERE id = \?/, [LOJA]],
        [/FROM produtos/, [{ id: 8, nome: 'Ração', preco: '50.00', estoque: 5 }]],
        [/INSERT INTO pedidos/, { insertId: 77 }],
        [/INSERT INTO itenspedido|UPDATE produtos|INSERT INTO historico_status/, { affectedRows: 1 }]
    ]);
    simularMapas(t);
    const get = axios.get;
    t.mock.method(axios, 'get', (...args) => { consultas.push({ sql: 'MAPA' }); return get(...args); });
    const dados = { loja_id: 4, itens: [{ produto_id: 8, quantidade: 1 }], modalidade_entrega: 'entrega', contato: { nome: 'Ana', telefone: '11' }, endereco: { ...ENDERECO, latitude: -23.55, longitude: -46.63 } };

    await assert.rejects(criarPedidoReservado({ usuarioId: 10, dados: { ...dados, frete_confirmado: 5 } }), (e) => e.status === 409);
    assert.ok(!consultas.some((c) => c.sql === 'BEGIN'));

    const pedido = await criarPedidoReservado({ usuarioId: 10, dados: { ...dados, frete_confirmado: 13 } });
    assert.deepEqual([pedido.frete, pedido.total], [13, 63]);
    const ordem = consultas.map((c) => c.sql);
    assert.ok(ordem.lastIndexOf('MAPA') < ordem.indexOf('BEGIN'));
    const insert = consultas.find((c) => /^INSERT INTO pedidos/.test(c.sql));
    assert.ok(insert.values.includes('01310200') && insert.values.includes('Rua A'));
});

test('POST /pedidos/calcular-frete: responde frete, distância e precisão, e limita por conta', async (t) => {
    bancoDaLoja(t);
    simularMapas(t);
    await comServidor('/pedidos', pedidosRoutes, async (base) => {
        const calcularComo = (usuario) => pedir(base, 'POST', '/pedidos/calcular-frete', usuario, { loja_id: 4, endereco: ENDERECO });
        assert.equal((await calcularComo(null)).status, 401);
        const r = await calcularComo(USUARIOS.cliente);
        assert.deepEqual([r.status, r.body], [200, { frete: 13, distancia_km: 4, estimada: false, precisao: 'rua' }]);
        for (let i = 2; i <= 40; i++) await calcularComo(USUARIOS.cliente);
        assert.equal((await calcularComo(USUARIOS.cliente)).status, 429);
        assert.equal((await calcularComo(USUARIOS.outroCliente)).status, 200);
    });
});

test('fila cheia: recusa na hora em vez de deixar o cliente esperando', async () => {
    const { consultar } = criarConsultaLimitada({ maximoNaFila: 1 });
    const primeira = consultar('a', async () => 1);
    await assert.rejects(consultar('b', async () => 2), /Fila de consultas cheia/);
    assert.equal(await primeira, 1);
    assert.equal(await consultar('a', async () => 9), 1, 'guardado na memória');
});
