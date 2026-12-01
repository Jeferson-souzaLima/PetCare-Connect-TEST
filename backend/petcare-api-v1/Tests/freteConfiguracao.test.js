const assert = require('node:assert/strict');
const test = require('node:test');
const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

// O controller guarda a função do geocoding ao carregar: o substituto entra antes das rotas.
const geocoding = require('../Services/geocodingService');
let coordenadasDoMapa = null;
geocoding.buscarCoordenadas = async () => coordenadasDoMapa;

const db = require('../db');
const lojasRoutes = require('../Routes/lojas');
const { validarDadosLoja } = require('../utils/validacaoLoja');
const { calcularFrete } = require('../Services/pedidoCheckoutService');

const LOJA_VALIDA = { nome_fantasia: 'Pet Feliz', entrega_ativa: true, taxa_entrega_fixa: 5, taxa_entrega_por_km: 2, raio_entrega_km: 8 };

test('configuração do frete: aceita grátis, fixo e por distância; arredonda centavos', () => {
    assert.equal(validarDadosLoja({ ...LOJA_VALIDA, taxa_entrega_fixa: 0, taxa_entrega_por_km: 0 }).erro, undefined, 'grátis');
    assert.equal(validarDadosLoja({ ...LOJA_VALIDA, taxa_entrega_por_km: 0 }).erro, undefined, 'só taxa fixa');
    assert.equal(validarDadosLoja({ ...LOJA_VALIDA, taxa_entrega_fixa: '4.999' }).loja.taxa_entrega_fixa, 5);
});

test('configuração do frete: recusa valores fora dos limites com mensagem clara', () => {
    for (const [campo, valor, mensagem] of [
        ['taxa_entrega_fixa', -1, /taxa fixa/],
        ['taxa_entrega_fixa', 501, /taxa fixa/],
        ['taxa_entrega_por_km', 51, /por km/],
        ['raio_entrega_km', 0, /distância máxima/],
        ['raio_entrega_km', 101, /distância máxima/],
        ['raio_entrega_km', 'abc', /distância máxima/]
    ]) {
        assert.match(validarDadosLoja({ ...LOJA_VALIDA, [campo]: valor }).erro, mensagem, `${campo}=${valor}`);
    }
});

test('salvar loja com entrega ativa, mas endereço não achado no mapa: salva e avisa o lojista', async (t) => {
    simularBanco(t, db, [[/UPDATE lojas/, { affectedRows: 1 }]]);
    const salvar = () => comServidor('/lojas', lojasRoutes, (b) => pedir(b, 'PUT', '/lojas/minha', USUARIOS.lojista, LOJA_VALIDA));

    coordenadasDoMapa = null;
    let r = await salvar();
    assert.equal(r.status, 200);
    assert.equal(r.body.loja.localizada, false);
    assert.match(r.body.aviso, /Não encontramos o endereço da loja no mapa/);

    coordenadasDoMapa = { latitude: -23.5, longitude: -46.6 };
    r = await salvar();
    assert.equal(r.body.loja.localizada, true);
    assert.equal(r.body.aviso, undefined);
});

test('frete fora do raio: a mensagem diz a distância e até onde a loja entrega', async (t) => {
    simularBanco(t, db, [[/FROM lojas WHERE id = \?/, [{ id: 4, entrega_ativa: 1, latitude: -23.55, longitude: -46.63, raio_entrega_km: '10.00', taxa_entrega_fixa: '5.00', taxa_entrega_por_km: '2.00' }]]]);
    await assert.rejects(
        calcularFrete({ lojaId: 4, latitude: -22.9, longitude: -43.2 }),
        (erro) => erro.status === 400 && /fica a [\d.,]+ km e a loja entrega até 10 km/.test(erro.message)
    );
    const dentro = await calcularFrete({ lojaId: 4, latitude: -23.56, longitude: -46.63 });
    assert.equal(dentro.frete, Number((5 + dentro.distancia_km * 2).toFixed(2)));
});
