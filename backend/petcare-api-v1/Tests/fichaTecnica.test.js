const assert = require('node:assert/strict');
const test = require('node:test');
const { comServidor, pedir, simularBanco, USUARIOS } = require('./apoioAcesso');

const db = require('../db');
const produtosRoutes = require('../Routes/produtos');
const servicosRoutes = require('../Routes/servicos');
const { normalizarFicha } = require('../utils/fichaTecnica');
const { fichaComumDoProduto, codigoBarrasValido } = require('../utils/validarCatalogo');
const { CAMPOS_SERVICO, camposDoProduto } = require('../Config/fichaTecnica');

/*
 * Ficha técnica: campos comuns do produto (marca, conteúdo, código de barras e medidas),
 * campos de cada categoria e do serviço no JSON "ficha", com as espécies obrigatórias.
 */

test('ficha da categoria: espécies obrigatórias, opções da lista, só os campos da categoria', () => {
    const racao = camposDoProduto('racoes');
    assert.match(normalizarFicha({}, racao).erro, /Indicado para/);
    assert.match(normalizarFicha({ especies: [] }, racao).erro, /Indicado para/);
    assert.match(normalizarFicha({ especies: ['Dinossauro'] }, racao).erro, /valor inválido/);
    assert.match(normalizarFicha(null, racao).erro, /Ficha técnica inválida/);
    assert.match(normalizarFicha(['Gato'], racao).erro, /Ficha técnica inválida/);

    const { ficha } = normalizarFicha({
        especies: ['Gato', 'Cachorro', 'Gato'],
        porte: ['Grande', 'Mini'],
        sabor: '  frango  ',
        ingredientes: '',
        niveis_garantia: { proteina_bruta: '260', umidade: 100, fosforo: '' },
        tamanho: 'M', // de outra categoria: ignorado
        qualquer: 'coisa'
    }, racao);
    assert.deepEqual(ficha, {
        especies: ['Cachorro', 'Gato'],
        porte: ['Mini', 'Grande'],
        sabor: 'frango',
        niveis_garantia: { umidade: 100, proteina_bruta: 260 }
    });

    assert.match(normalizarFicha({ especies: ['Gato'], niveis_garantia: { umidade: 1001 } }, racao).erro, /umidade/);
    assert.match(normalizarFicha({ especies: ['Gato'], niveis_garantia: { umidade: 'abc' } }, racao).erro, /umidade/);
    assert.match(normalizarFicha({ especies: ['Gato'], sabor: 'x'.repeat(121) }, racao).erro, /até 120/);
    assert.equal(normalizarFicha({ especies: ['Gato'], ingredientes: 'x'.repeat(2000) }, racao).erro, undefined);

    const saude = camposDoProduto('saude-veterinaria');
    assert.deepEqual(normalizarFicha({ especies: ['Gato'], exige_receita: false }, saude).ficha, { especies: ['Gato'], exige_receita: false });
    assert.match(normalizarFicha({ especies: ['Gato'], exige_receita: 'sim' }, saude).erro, /prescrição/);

    const brinquedo = camposDoProduto('brinquedos');
    assert.deepEqual(normalizarFicha({ especies: ['Gato'], tamanho: 'G' }, brinquedo).ficha, { especies: ['Gato'], tamanho: 'G' });
    assert.match(normalizarFicha({ especies: ['Gato'], tamanho: 'XG' }, brinquedo).erro, /Tamanho/);

    // Categoria sem lista própria: só as espécies.
    assert.deepEqual(normalizarFicha({ especies: ['Peixe'], sabor: 'x' }, camposDoProduto('nova')).ficha, { especies: ['Peixe'] });
});

test('código de barras confere o dígito verificador', () => {
    for (const valido of ['4006381333931', '73513537', '036000291452', '10012345678902']) assert.equal(codigoBarrasValido(valido), true, valido);
    for (const invalido of ['4006381333932', '1234567', '123456789', 'abcdefgh', '']) assert.equal(codigoBarrasValido(invalido), false, invalido);
});

test('campos comuns: marca e conteúdo obrigatórios no cadastro; na edição, vazio mantém', () => {
    const completo = { marca: ' Golden ', conteudo_valor: '15', conteudo_unidade: 'kg' };
    assert.deepEqual(fichaComumDoProduto(completo).dados, { marca: 'Golden', conteudo_valor: 15, conteudo_unidade: 'kg' });
    assert.match(fichaComumDoProduto({ ...completo, marca: '' }).erro, /marca/);
    assert.match(fichaComumDoProduto({ ...completo, conteudo_valor: '0' }).erro, /conteúdo/);
    assert.match(fichaComumDoProduto({ ...completo, conteudo_unidade: 'ton' }).erro, /unidade/);
    assert.match(fichaComumDoProduto({ ...completo, conteudo_unidade: '' }).erro, /unidade/);

    // Edição: marca e conteúdo vazios mantêm os atuais; opcionais ausentes mantêm, vazios apagam.
    assert.deepEqual(fichaComumDoProduto({ marca: null, conteudo_valor: '', conteudo_unidade: null }, { cadastro: false }).dados, {});
    assert.deepEqual(
        fichaComumDoProduto({ codigo_barras: '', peso_kg: null, altura_cm: '30.5', largura_cm: undefined }, { cadastro: false }).dados,
        { codigo_barras: null, peso_kg: null, altura_cm: 30.5 }
    );
    assert.match(fichaComumDoProduto({ conteudo_valor: '2' }, { cadastro: false }).erro, /unidade/);

    assert.deepEqual(fichaComumDoProduto({ ...completo, codigo_barras: '4006 3813 3393 1', peso_kg: '0.350' }).dados.codigo_barras, '4006381333931');
    assert.match(fichaComumDoProduto({ ...completo, codigo_barras: '4006381333932' }).erro, /Código de barras/);
    assert.match(fichaComumDoProduto({ ...completo, peso_kg: '0.0001' }).erro, /peso/);
    assert.match(fichaComumDoProduto({ ...completo, altura_cm: '501' }).erro, /altura/);
    assert.match(fichaComumDoProduto({ ...completo, comprimento_cm: '-1' }).erro, /comprimento/);
});

const PRODUTO = { nome: 'Ração', preco: '50.00', estoque: 3, categoria_id: 1, marca: 'Golden', conteudo_valor: '15', conteudo_unidade: 'kg' };

function bancoDeProdutos(t, produtoAtual = { produto_id: 1, loja_id: 2, ativo: 1, categoria_id: 7 }) {
    return simularBanco(t, db, [
        [/FROM categorias_produto WHERE id = \?/, (v) => [{ id: Number(v[0]), slug: { 1: 'racoes', 7: 'brinquedos' }[v[0]] }]],
        [/^\s*INSERT INTO produtos/, { insertId: 9 }],
        [/^\s*UPDATE produtos/, { affectedRows: 1 }],
        [/FROM produtos p/, [{ ...produtoAtual, ficha: '{"especies":["Gato"]}', categoria_slug: 'brinquedos', categoria_nome: 'Brinquedos' }]]
    ]);
}

const comProdutos = (fn) => comServidor('/produtos', produtosRoutes, fn);

test('GET /produtos/ficha-tecnica é público e traz unidades, espécies e campos por categoria', async () => {
    const r = await comProdutos((b) => pedir(b, 'GET', '/produtos/ficha-tecnica'));
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.unidades.map((u) => u.id), ['g', 'kg', 'ml', 'l', 'un']);
    assert.equal(r.body.especies.id, 'especies');
    assert.ok(r.body.porCategoria.racoes.some((campo) => campo.id === 'niveis_garantia'));
});

test('cadastro do produto exige a ficha e grava os campos da categoria escolhida', async (t) => {
    const consultas = bancoDeProdutos(t);
    await comProdutos(async (b) => {
        const semFicha = await pedir(b, 'POST', '/produtos', USUARIOS.lojista, PRODUTO);
        assert.equal(semFicha.status, 400);
        assert.match(semFicha.body.mensagem, /Indicado para/);
        assert.equal((await pedir(b, 'POST', '/produtos', USUARIOS.lojista, { ...PRODUTO, marca: '', ficha: { especies: ['Gato'] } })).status, 400);

        const ok = await pedir(b, 'POST', '/produtos', USUARIOS.lojista, {
            ...PRODUTO,
            codigo_barras: '4006381333931',
            ficha: { especies: ['Gato'], sabor: 'Salmão', tamanho: 'G' }
        });
        assert.equal(ok.status, 201);
    });
    const inserts = consultas.filter((c) => /^INSERT INTO produtos/.test(c.sql));
    assert.equal(inserts.length, 1, 'só o válido é gravado');
    const valores = inserts[0].values;
    assert.deepEqual(valores.slice(9), [null, 'Golden', 15, 'kg', '4006381333931', null, null, null, null, '{"especies":["Gato"],"sabor":"Salmão"}']);
});

test('edição: ficha nula mantém a atual; enviada, segue a categoria atual ou a nova', async (t) => {
    const consultas = bancoDeProdutos(t);
    await comProdutos(async (b) => {
        // Ativar/desativar na lista: produto antigo vem com a ficha e a marca nulas.
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { nome: 'Ração', preco: '50.00', ativo: 0, ficha: null, marca: null })).status, 200);
        // Ficha sem categoria no corpo: usa a do produto (brinquedos), onde "sabor" não existe.
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { nome: 'Bola', preco: '50.00', ativo: 1, ficha: { especies: ['Cachorro'], sabor: 'x', tamanho: 'P' } })).status, 200);
        // Categoria nova (rações): a ficha segue a nova.
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...PRODUTO, ativo: 1, ficha: { especies: ['Cachorro'], sabor: 'Carne', tamanho: 'P' } })).status, 200);
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...PRODUTO, ativo: 1, ficha: { especies: [] } })).status, 400);
    });
    const [mantem, atual, nova] = consultas.filter((c) => /^UPDATE produtos/.test(c.sql));
    assert.doesNotMatch(mantem.sql, /ficha|marca/);
    assert.match(atual.sql, /ficha = \?/);
    assert.ok(atual.values.includes('{"especies":["Cachorro"],"tamanho":"P"}'));
    assert.ok(nova.values.includes('{"especies":["Cachorro"],"sabor":"Carne"}'));
    assert.equal(consultas.filter((c) => /^UPDATE produtos/.test(c.sql)).length, 3, 'ficha inválida não grava');
});

test('edição de produto de outra loja continua recusada antes de olhar a ficha', async (t) => {
    const consultas = bancoDeProdutos(t, { produto_id: 1, loja_id: 3, ativo: 1, categoria_id: 7 });
    const r = await comProdutos((b) => pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...PRODUTO, ativo: 1, ficha: { especies: ['Gato'] } }));
    assert.equal(r.status, 403);
    assert.equal(consultas.some((c) => /^UPDATE/.test(c.sql)), false);
});

test('GET /produtos/:id traz a categoria e a ficha como objeto', async (t) => {
    bancoDeProdutos(t);
    const r = await comProdutos((b) => pedir(b, 'GET', '/produtos/1'));
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.categoria, { nome: 'Brinquedos', slug: 'brinquedos' });
    assert.deepEqual(r.body.ficha, { especies: ['Gato'] });
});

const SERVICO = { nome: 'Banho', preco: '60.00', duracao_min: 60 };

function bancoDeServicos(t) {
    return simularBanco(t, db, [
        [/^\s*INSERT INTO servicos/, { insertId: 5 }],
        [/^\s*UPDATE servicos/, { affectedRows: 1 }],
        [/FROM servicos WHERE id = \?/, [{ id: 5, loja_id: 2, ativo: 1, imagem: null, ficha: null }]]
    ]);
}

const comServicos = (fn) => comServidor('/servicos', servicosRoutes, fn);

test('serviço: espécies atendidas obrigatórias no cadastro; edição sem ficha mantém a atual', async (t) => {
    const consultas = bancoDeServicos(t);
    await comServicos(async (b) => {
        const campos = await pedir(b, 'GET', '/servicos/ficha-tecnica');
        assert.equal(campos.status, 200);
        assert.deepEqual(campos.body.campos.map((c) => c.id), CAMPOS_SERVICO.map((c) => c.id));

        const sem = await pedir(b, 'POST', '/servicos', USUARIOS.lojista, SERVICO);
        assert.equal(sem.status, 400);
        assert.match(sem.body.mensagem, /Atende/);
        assert.equal((await pedir(b, 'POST', '/servicos', USUARIOS.lojista, { ...SERVICO, ficha: { especies: ['Cachorro'], porte: ['Gigante'], inclui: 'Banho e secagem' } })).status, 201);

        assert.equal((await pedir(b, 'PUT', '/servicos/5', USUARIOS.lojista, { ...SERVICO, ativo: 0, ficha: null })).status, 200);
        assert.equal((await pedir(b, 'PUT', '/servicos/5', USUARIOS.lojista, { ...SERVICO, ativo: 1, ficha: { especies: ['Gato'] } })).status, 200);
        assert.equal((await pedir(b, 'PUT', '/servicos/5', USUARIOS.lojista, { ...SERVICO, ativo: 1, ficha: { especies: ['Gato'], porte: ['Enorme'] } })).status, 400);
    });
    const [insert] = consultas.filter((c) => /^INSERT INTO servicos/.test(c.sql));
    assert.equal(insert.values.at(-1), '{"especies":["Cachorro"],"porte":["Gigante"],"inclui":"Banho e secagem"}');
    const [mantem, muda] = consultas.filter((c) => /^UPDATE servicos/.test(c.sql));
    assert.doesNotMatch(mantem.sql, /ficha/);
    assert.match(muda.sql, /ficha = \?/);
    assert.ok(muda.values.includes('{"especies":["Gato"]}'));
});
