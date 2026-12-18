const assert = require('node:assert/strict');
const test = require('node:test');
const ExcelJS = require('exceljs');
const JSZip = require('jszip');
const { comServidor, pedir, simularBanco, token, USUARIOS } = require('./apoioAcesso');

const db = require('../db');
const produtosRoutes = require('../Routes/produtos');
const servicosRoutes = require('../Routes/servicos');
const importacao = require('../Services/importacaoCatalogoService');
const { numeroDaPlanilha, tamanhoDescompactado, valorDaCelula } = require('../utils/planilha');

/*
 * Importação do catálogo por planilha: leitura segura, modelo, conferência das linhas com
 * as regras do cadastro, rotas só do lojista (loja do login) e SKU único na loja.
 */
const CATEGORIAS = [
    { id: 1, nome: 'Rações', slug: 'racoes' },
    { id: 5, nome: 'Brinquedos', slug: 'brinquedos' }
];
const EXISTENTES = [{ nome: 'Ração Velha', marca: 'Golden', conteudo_valor: '15.00', conteudo_unidade: 'kg', codigo_barras: '4006381333931', sku: 'RAC-1' }];

function bancoDaImportacao(t, extras = []) {
    return simularBanco(t, db, [
        ...extras,
        [/FROM categorias_produto ORDER BY/, CATEGORIAS],
        [/FROM produtos WHERE loja_id = \?/, EXISTENTES],
        [/FROM servicos WHERE loja_id = \?/, [{ nome: 'Banho' }]],
        [/^\s*INSERT INTO (produtos|servicos)/, { affectedRows: 1 }]
    ]);
}

/** INSERT de produto falha como se o SKU já existisse (índice único loja + SKU). */
function insertComSkuRepetido(t) {
    const anterior = db.query;
    t.mock.method(db, 'query', (sql, valores, cb) => (/^\s*INSERT INTO produtos/.test(sql)
        ? cb(Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }))
        : anterior(sql, valores, cb)));
}

/** Preenche o modelo gerado pela API (como o lojista faria no Excel). */
async function preencher(modelo, linhasPorAba) {
    const pasta = new ExcelJS.Workbook();
    await pasta.xlsx.load(modelo);
    for (const [aba, linhas] of Object.entries(linhasPorAba)) {
        const planilha = pasta.getWorksheet(aba);
        const titulos = planilha.getRow(1).values.slice(1).map((titulo) => String(titulo).replace(' *', ''));
        for (const linha of linhas) planilha.addRow(titulos.map((titulo) => linha[titulo] ?? null));
    }
    return Buffer.from(await pasta.xlsx.writeBuffer());
}

const RACAO = { Nome: 'Ração Premium 15 kg', 'Preço (R$)': '129,90', Estoque: 10, Marca: 'Golden', 'Conteúdo': 15, Unidade: 'kg', 'Indicado para': 'cachorro, Gato' };

test('leitura da planilha: números brasileiros, valor salvo das fórmulas e zip conferido', async () => {
    assert.equal(numeroDaPlanilha('129,90'), 129.9);
    assert.equal(numeroDaPlanilha('R$ 1.299,90'), 1299.9);
    assert.equal(numeroDaPlanilha('15.3'), 15.3);
    assert.equal(numeroDaPlanilha(7), 7);
    assert.equal(numeroDaPlanilha('dez'), 'dez');

    assert.equal(valorDaCelula({ value: { formula: 'SYSTEM("rm")', result: 42 } }), 42);
    assert.equal(valorDaCelula({ value: { richText: [{ text: 'Ra' }, { text: 'ção' }] } }), 'Ração');
    assert.equal(valorDaCelula({ value: { text: 'link', hyperlink: 'http://x' } }), 'link');
    assert.equal(valorDaCelula({ value: '   ' }), null);

    const pasta = new ExcelJS.Workbook();
    pasta.addWorksheet('A').addRow(['x'.repeat(5000)]);
    const arquivo = Buffer.from(await pasta.xlsx.writeBuffer());
    assert.ok(tamanhoDescompactado(arquivo) > 5000);
    assert.equal(tamanhoDescompactado(Buffer.from('não é um zip, só texto qualquer aqui')), null);
});

test('modelo de produtos: instruções, uma aba por categoria, colunas da ficha e listas', async (t) => {
    bancoDaImportacao(t);
    const pasta = new ExcelJS.Workbook();
    await pasta.xlsx.load(await importacao.modeloDeProdutos());
    assert.deepEqual(pasta.worksheets.map((p) => p.name), ['Instruções', 'Rações', 'Brinquedos']);

    const racoes = pasta.getWorksheet('Rações');
    const titulos = racoes.getRow(1).values.slice(1);
    for (const titulo of ['Nome *', 'Código interno (SKU)', 'Marca *', 'Unidade *', 'Indicado para *', 'Proteína bruta (mín.) (g/kg)', 'Código de barras (EAN)']) {
        assert.ok(titulos.includes(titulo), titulo);
    }
    assert.match(racoes.getCell('A2').value, /^EXEMPLO/);
    assert.ok(Object.keys(racoes.dataValidations.model).length > 0, 'listas suspensas');
    assert.ok(pasta.getWorksheet('Brinquedos').getRow(1).values.includes('Tamanho'));
    assert.ok(!pasta.getWorksheet('Brinquedos').getRow(1).values.includes('Sabor'));
});

test('conferência: regras do cadastro, SKU único, avisos de repetidos e linha EXEMPLO ignorada', async (t) => {
    bancoDaImportacao(t);
    const arquivo = await preencher(await importacao.modeloDeProdutos(), {
        'Rações': [
            { ...RACAO, 'Código interno (SKU)': 'RAC-2', 'Código de barras (EAN)': '4006381333931', 'Proteína bruta (mín.) (g/kg)': '260' },
            { ...RACAO, Nome: 'Sem marca', Marca: null },
            { ...RACAO, Nome: 'Espécie errada', 'Indicado para': 'Dinossauro' },
            { ...RACAO, Nome: 'SKU da loja', 'Código interno (SKU)': 'rac-1' },
            { ...RACAO, Nome: 'SKU repetido', 'Código interno (SKU)': 'RAC-2' },
            { ...RACAO, Nome: 'Ração Velha' },
            {}
        ],
        Brinquedos: [{ Nome: 'Bola', 'Preço (R$)': 20, Estoque: 3, Marca: 'Kong', 'Conteúdo': 1, Unidade: 'unidade(s)', 'Indicado para': 'Cachorro', Tamanho: 'm' },
            { Nome: 'Caixa', 'Preço (R$)': 90, Estoque: 1, Marca: 'Furacão', 'Conteúdo': 1, Unidade: 'un', 'Indicado para': 'Gato', Tamanho: 'Nº 2' }]
    });
    const { prontos, problemas, avisos } = await importacao.analisarProdutos(arquivo, 2);

    assert.deepEqual(prontos.map((p) => p.produto.nome), ['Ração Premium 15 kg', 'Ração Velha', 'Bola']);
    const [racao, , bola] = prontos;
    assert.equal(racao.produto.ativo, 0, 'entra inativo (falta foto)');
    assert.equal(racao.produto.preco, 129.9);
    assert.equal(racao.produto.categoria_id, 1);
    assert.equal(racao.produto.sku, 'RAC-2');
    assert.deepEqual(JSON.parse(racao.produto.ficha), { especies: ['Cachorro', 'Gato'], niveis_garantia: { proteina_bruta: 260 } });
    assert.equal(bola.produto.conteudo_unidade, 'un');
    assert.deepEqual(JSON.parse(bola.produto.ficha), { especies: ['Cachorro'], tamanho: 'M' });
    assert.equal('loja_id' in racao.produto, false, 'a loja vem do login, não da planilha');

    assert.deepEqual(problemas.map((p) => [p.aba, p.linha]), [['Rações', 4], ['Rações', 5], ['Rações', 6], ['Rações', 7], ['Brinquedos', 4]]);
    assert.match(problemas[0].mensagem, /marca/);
    assert.match(problemas[1].mensagem, /"Dinossauro" não é uma opção/);
    assert.match(problemas[2].mensagem, /já está em outro produto/);
    assert.match(problemas[3].mensagem, /se repete na planilha \(aba Rações, linha 3\)/);
    assert.match(problemas[4].mensagem, /Tamanho: "Nº 2" não é uma opção\. Use: PP, P, M, G, GG, Único/);

    assert.deepEqual(avisos.map((a) => a.linha), [3, 8]);
    assert.match(avisos[0].mensagem, /código de barras/);
    assert.match(avisos[1].mensagem, /mesmo nome, marca e conteúdo/);
});

test('arquivo que não é do modelo, sem colunas obrigatórias ou com linhas demais é recusado', async (t) => {
    bancoDaImportacao(t);
    await assert.rejects(importacao.analisarProdutos(Buffer.from('texto'), 2), { status: 400, message: /Não foi possível ler/ });

    const outra = new ExcelJS.Workbook();
    outra.addWorksheet('Planilha1').addRow(['Nome']);
    await assert.rejects(importacao.analisarProdutos(Buffer.from(await outra.xlsx.writeBuffer()), 2), { status: 400, message: /abas de categoria/ });

    const semColuna = new ExcelJS.Workbook();
    semColuna.addWorksheet('Rações').addRows([['Nome *', 'Preço (R$) *'], ['Ração', 10]]);
    const analise = await importacao.analisarProdutos(Buffer.from(await semColuna.xlsx.writeBuffer()), 2);
    assert.equal(analise.prontos.length, 0);
    assert.match(analise.problemas[0].mensagem, /Faltam colunas obrigatórias: "Estoque", "Marca"/);

    const muitas = await preencher(await importacao.modeloDeProdutos(), { 'Rações': Array.from({ length: importacao.LIMITE_LINHAS + 1 }, () => RACAO) });
    await assert.rejects(importacao.analisarProdutos(muitas, 2), { status: 400, message: /limite é 500/ });
});

test('planilha regravada por outro programa (notas com caminho absoluto, como o openpyxl) é lida', async (t) => {
    bancoDaImportacao(t);
    const zip = await JSZip.loadAsync(await preencher(await importacao.modeloDeProdutos(), { 'Rações': [RACAO] }));
    for (const nome of Object.keys(zip.files).filter((n) => n.startsWith('xl/worksheets/_rels/') && n.endsWith('.rels'))) {
        const xml = await zip.file(nome).async('string');
        zip.file(nome, xml.replaceAll('Target="../', 'Target="/xl/'));
    }
    const comoOpenpyxl = await zip.generateAsync({ type: 'nodebuffer' });

    await assert.rejects(new ExcelJS.Workbook().xlsx.load(comoOpenpyxl));
    const analise = await importacao.analisarProdutos(comoOpenpyxl, 2);
    assert.equal(analise.prontos.length, 1);
    assert.deepEqual(analise.problemas, []);
});

test('modelo trocado: a planilha de serviços em produtos (e o contrário) diz onde importar', async (t) => {
    bancoDaImportacao(t);
    await assert.rejects(importacao.analisarProdutos(await importacao.modeloDeServicos(), 2), { status: 400, message: /planilha de serviços.*Meus Serviços/ });
    await assert.rejects(importacao.analisarServicos(await importacao.modeloDeProdutos(), 2), { status: 400, message: /planilha de produtos.*Meus Produtos/ });
});

/** Envia a planilha como o site envia (multipart, campo "planilha"). */
async function enviar(base, rota, usuario, conteudo, nome = 'produtos.xlsx') {
    const corpo = new FormData();
    corpo.append('planilha', new Blob([conteudo], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nome);
    const headers = usuario ? { Authorization: `Bearer ${token(usuario)}` } : {};
    const resposta = await fetch(`${base}${rota}`, { method: 'POST', headers, body: corpo });
    return { status: resposta.status, body: await resposta.json() };
}

test('rotas de produtos: só lojista, prévia não grava, importação grava tudo inativo na loja do login', async (t) => {
    const consultas = bancoDaImportacao(t);
    const arquivo = await preencher(await importacao.modeloDeProdutos(), { 'Rações': [RACAO, { ...RACAO, Nome: 'Outra', Marca: null }] });

    await comServidor('/produtos', produtosRoutes, async (b) => {
        assert.equal((await pedir(b, 'GET', '/produtos/importacao/modelo')).status, 401);
        assert.equal((await pedir(b, 'GET', '/produtos/importacao/modelo', USUARIOS.cliente)).status, 403);
        const modelo = await fetch(`${b}/produtos/importacao/modelo`, { headers: { Authorization: `Bearer ${token(USUARIOS.lojista)}` } });
        assert.equal(modelo.status, 200);
        assert.match(modelo.headers.get('content-disposition'), /modelo-produtos-petcare\.xlsx/);

        assert.equal((await enviar(b, '/produtos/importacao/previa', null, arquivo)).status, 401);
        assert.equal((await enviar(b, '/produtos/importacao/previa', USUARIOS.cliente, arquivo)).status, 403);
        const txt = await enviar(b, '/produtos/importacao/previa', USUARIOS.lojista, 'oi', 'produtos.txt');
        assert.equal(txt.status, 400);
        assert.match(txt.body.mensagem, /\.xlsx/);
        const grande = await enviar(b, '/produtos/importacao/previa', USUARIOS.lojista, Buffer.alloc(2 * 1024 * 1024 + 1));
        assert.equal(grande.status, 400);
        assert.match(grande.body.mensagem, /2 MB/);

        const previa = await enviar(b, '/produtos/importacao/previa', USUARIOS.lojista, arquivo);
        assert.equal(previa.status, 200);
        assert.deepEqual(previa.body.prontos, [{ aba: 'Rações', linha: 3, nome: 'Ração Premium 15 kg' }]);
        assert.equal(previa.body.problemas.length, 1);
        assert.equal(consultas.some((c) => /^INSERT/.test(c.sql)), false, 'a prévia não grava');

        const feita = await enviar(b, '/produtos/importacao', USUARIOS.lojista, arquivo);
        assert.equal(feita.status, 201);
        assert.deepEqual(feita.body, { criados: 1, problemas: 1 });
    });

    const insert = consultas.find((c) => /^INSERT INTO produtos/.test(c.sql));
    assert.match(insert.sql, /VALUES \?$/);
    const [linha] = insert.values[0];
    assert.equal(linha[0], 'Ração Premium 15 kg');
    assert.equal(linha[6], 0, 'ativo = 0');
    assert.equal(linha[7], 2, 'loja do token');
    assert.equal(consultas.find((c) => /FROM produtos WHERE loja_id/.test(c.sql)).values[0], 2);
});

test('importação sem nenhuma linha pronta não grava; SKU usado no meio do caminho vira 409', async (t) => {
    const consultas = bancoDaImportacao(t);
    const ruim = await preencher(await importacao.modeloDeProdutos(), { 'Rações': [{ ...RACAO, Marca: null }] });
    const boa = await preencher(await importacao.modeloDeProdutos(), { 'Rações': [RACAO] });
    await comServidor('/produtos', produtosRoutes, async (b) => {
        const nenhum = await enviar(b, '/produtos/importacao', USUARIOS.lojista, ruim);
        assert.equal(nenhum.status, 400);
        assert.match(nenhum.body.mensagem, /Nenhum produto pronto/);
        assert.equal(consultas.some((c) => /^INSERT/.test(c.sql)), false);

        insertComSkuRepetido(t);
        const repetido = await enviar(b, '/produtos/importacao', USUARIOS.lojista, boa);
        assert.equal(repetido.status, 409);
    });
});

test('serviços: modelo com a aba Serviços; importação grava ativos na loja do login', async (t) => {
    const consultas = bancoDaImportacao(t);
    const pasta = new ExcelJS.Workbook();
    await pasta.xlsx.load(await importacao.modeloDeServicos());
    assert.deepEqual(pasta.worksheets.map((p) => p.name), ['Instruções', 'Serviços']);

    const arquivo = await preencher(await importacao.modeloDeServicos(), {
        'Serviços': [
            { Nome: 'Tosa', 'Preço (R$)': '70,00', 'Duração (min)': 90, Atende: 'Cachorro', 'Portes atendidos': 'Pequeno, Médio', 'O que está incluso': 'Tosa e banho' },
            { Nome: 'banho', 'Preço (R$)': 50, 'Duração (min)': 60, Atende: 'Gato' },
            { Nome: 'Sem espécie', 'Preço (R$)': 50, 'Duração (min)': 60 }
        ]
    });
    await comServidor('/servicos', servicosRoutes, async (b) => {
        const previa = await enviar(b, '/servicos/importacao/previa', USUARIOS.lojista, arquivo, 'servicos.xlsx');
        assert.equal(previa.status, 200);
        assert.deepEqual(previa.body.prontos.map((p) => p.nome), ['Tosa', 'banho']);
        assert.match(previa.body.avisos[0].mensagem, /já existe um serviço com este nome/);
        assert.match(previa.body.problemas[0].mensagem, /Atende/);
        assert.equal((await enviar(b, '/servicos/importacao', USUARIOS.lojista, arquivo, 'servicos.xlsx')).status, 201);
    });
    const insert = consultas.find((c) => /^INSERT INTO servicos/.test(c.sql));
    assert.deepEqual(insert.values[0][0], [2, 'Tosa', null, 70, 90, 1, '{"especies":["Cachorro"],"porte":["Pequeno","Médio"],"inclui":"Tosa e banho"}']);
});

test('produto sem foto não é ativado; SKU inválido ou repetido no cadastro é recusado', async (t) => {
    const semFoto = [{ produto_id: 1, loja_id: 2, ativo: 0, categoria_id: 1 }];
    const comFoto = [{ produto_id: 1, loja_id: 2, ativo: 0, categoria_id: 1, imagem_id: 9, imagem_caminho: '/x.jpg', imagem_principal: 1 }];
    let linhas = semFoto;
    const consultas = simularBanco(t, db, [
        [/FROM categorias_produto WHERE id = \?/, [{ id: 1, slug: 'racoes' }]],
        [/^\s*UPDATE produtos/, { affectedRows: 1 }],
        [/FROM produtos p/, () => linhas]
    ]);
    insertComSkuRepetido(t);

    const corpo = { nome: 'Ração', preco: '50.00', estoque: 3, categoria_id: 1, marca: 'Golden', conteudo_valor: 15, conteudo_unidade: 'kg', ficha: { especies: ['Gato'] } };
    await comServidor('/produtos', produtosRoutes, async (b) => {
        const ativar = await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...corpo, ativo: 1 });
        assert.equal(ativar.status, 400);
        assert.match(ativar.body.mensagem, /foto/);
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...corpo, ativo: 0, preco: '55.00' })).status, 200, 'editar inativo sem foto pode');
        linhas = comFoto;
        assert.equal((await pedir(b, 'PUT', '/produtos/1', USUARIOS.lojista, { ...corpo, ativo: 1 })).status, 200);

        const invalido = await pedir(b, 'POST', '/produtos', USUARIOS.lojista, { ...corpo, sku: 'tem espaço' });
        assert.equal(invalido.status, 400);
        assert.match(invalido.body.mensagem, /SKU/);
        const repetido = await pedir(b, 'POST', '/produtos', USUARIOS.lojista, { ...corpo, sku: 'RAC-1' });
        assert.equal(repetido.status, 409);
        assert.match(repetido.body.mensagem, /SKU/);
    });
    assert.equal(consultas.filter((c) => /^UPDATE/.test(c.sql)).length, 2);
});
