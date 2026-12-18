/*
 * Importação do catálogo por planilha (.xlsx): o modelo para baixar, a leitura do arquivo e
 * a conferência de cada linha com as MESMAS regras do cadastro pela tela
 * (produtoNovoParaGravar e servicoNovoParaGravar). Produtos entram inativos (falta a foto);
 * serviços entram ativos (sem foto, mostram a logo da loja).
 */
const ExcelJS = require('exceljs');
const { consultar, erroDeNegocio } = require('../utils/transacao');
const { normalizar, numeroDaPlanilha, semNotas, tamanhoDescompactado, valorDaCelula } = require('../utils/planilha');
const { produtoNovoParaGravar, servicoNovoParaGravar } = require('../utils/validarCatalogo');
const { CAMPOS_SERVICO, UNIDADES_CONTEUDO, camposDoProduto } = require('../Config/fichaTecnica');

const LIMITE_LINHAS = 500;
const LIMITE_DESCOMPACTADO = 30 * 1024 * 1024;
const LINHAS_COM_LISTA = LIMITE_LINHAS + 1; // listas suspensas até a última linha aceita
const ARQUIVO_INVALIDO = 'Não foi possível ler o arquivo. Envie a planilha modelo PetCare em formato .xlsx.';
const ABA_SERVICOS = 'Serviços';
const MARCA_EXEMPLO = 'exemplo';

// ---------- Colunas

const coluna = (chave, rotulo, tipo, extra = {}) => ({ chave, rotulo, tipo, ...extra });

/** Colunas da ficha técnica (níveis de garantia viram uma coluna por item). */
function colunasDaFicha(campos) {
    return campos.flatMap((campo) => {
        if (campo.tipo === 'niveis') {
            return campo.itens.map((item) => coluna(`ficha.${campo.id}.${item.id}`, `${item.rotulo} (g/kg)`, 'numero'));
        }
        return [coluna(`ficha.${campo.id}`, campo.rotulo, campo.tipo, { obrigatorio: campo.obrigatorio, opcoes: campo.opcoes, exemplo: campo.exemplo })];
    });
}

function colunasDoProduto(slug) {
    const [especies, ...daCategoria] = camposDoProduto(slug);
    return [
        coluna('nome', 'Nome', 'texto', { obrigatorio: true, largura: 42 }),
        coluna('sku', 'Código interno (SKU)', 'codigo'),
        coluna('preco', 'Preço (R$)', 'numero', { obrigatorio: true }),
        coluna('preco_promocional', 'Preço promocional (R$)', 'numero'),
        coluna('estoque', 'Estoque', 'numero', { obrigatorio: true }),
        coluna('marca', 'Marca', 'texto', { obrigatorio: true }),
        coluna('conteudo_valor', 'Conteúdo', 'numero', { obrigatorio: true }),
        coluna('conteudo_unidade', 'Unidade', 'unidade', { obrigatorio: true, opcoes: UNIDADES_CONTEUDO.map((u) => u.rotulo) }),
        ...colunasDaFicha([especies, ...daCategoria]),
        coluna('descricao', 'Descrição', 'texto_longo', { largura: 42 }),
        coluna('codigo_barras', 'Código de barras (EAN)', 'codigo'),
        coluna('peso_kg', 'Peso com embalagem (kg)', 'numero'),
        coluna('altura_cm', 'Altura da embalagem (cm)', 'numero'),
        coluna('largura_cm', 'Largura da embalagem (cm)', 'numero'),
        coluna('comprimento_cm', 'Comprimento da embalagem (cm)', 'numero')
    ];
}

const COLUNAS_SERVICO = [
    coluna('nome', 'Nome', 'texto', { obrigatorio: true, largura: 36 }),
    coluna('preco', 'Preço (R$)', 'numero', { obrigatorio: true }),
    coluna('duracao_min', 'Duração (min)', 'numero', { obrigatorio: true }),
    ...colunasDaFicha(CAMPOS_SERVICO),
    coluna('descricao', 'Descrição', 'texto_longo', { largura: 42 })
];

const tituloDaColuna = (col) => `${col.rotulo}${col.obrigatorio ? ' *' : ''}`;
const chaveDoTitulo = (titulo) => normalizar(String(titulo ?? '').replace(/\*/g, ''));

/** Nome de aba aceito pelo Excel (até 31 caracteres, sem : \ / ? * [ ]). */
const nomeDaAba = (nome) => nome.replace(/[:\\/?*[\]]/g, ' ').slice(0, 31);

// ---------- Leitura de cada valor

const SIM = ['sim', 's', 'x', 'true'];
const NAO = ['nao', 'n', 'false'];
const UNIDADE_POR_TEXTO = new Map([
    ...UNIDADES_CONTEUDO.flatMap((u) => [[normalizar(u.id), u.id], [normalizar(u.rotulo), u.id]]),
    ['unidade', 'un'], ['unidades', 'un'], ['litro', 'l'], ['litros', 'l']
]);

const opcaoDaLista = (opcoes, texto) => opcoes.find((opcao) => normalizar(opcao) === normalizar(texto));

/** Valor da célula no formato da API ({ valor }) ou { erro } com a explicação. */
function lerValor(col, bruto) {
    if (bruto === null) return { valor: undefined };
    switch (col.tipo) {
        case 'numero':
            return { valor: numeroDaPlanilha(bruto) };
        case 'codigo':
            return { valor: typeof bruto === 'number' ? String(Math.round(bruto)) : String(bruto) };
        case 'unidade':
            return { valor: UNIDADE_POR_TEXTO.get(normalizar(bruto)) ?? String(bruto) };
        case 'opcao': {
            const opcao = opcaoDaLista(col.opcoes, bruto);
            return opcao ? { valor: opcao } : { erro: `${col.rotulo}: "${String(bruto).trim()}" não é uma opção. Use: ${col.opcoes.join(', ')}.` };
        }
        case 'sim_nao': {
            const texto = normalizar(bruto);
            if (SIM.includes(texto)) return { valor: true };
            if (NAO.includes(texto)) return { valor: false };
            return { erro: `${col.rotulo}: escreva Sim ou Não.` };
        }
        case 'multipla': {
            const partes = String(bruto).split(/[,;]/).map((parte) => parte.trim()).filter(Boolean);
            const escolhidas = [];
            for (const parte of partes) {
                const opcao = opcaoDaLista(col.opcoes, parte);
                if (!opcao) return { erro: `${col.rotulo}: "${parte}" não é uma opção. Use: ${col.opcoes.join(', ')}.` };
                escolhidas.push(opcao);
            }
            return { valor: escolhidas };
        }
        default:
            return { valor: String(bruto) };
    }
}

/** Grava o valor no corpo pelo caminho da chave ("ficha.niveis_garantia.umidade"). */
function colocar(corpo, chave, valor) {
    const partes = chave.split('.');
    let destino = corpo;
    for (const parte of partes.slice(0, -1)) destino = destino[parte] ??= {};
    destino[partes.at(-1)] = valor;
}

/** Corpo no formato da API ({ corpo }) ou { erro } do primeiro valor que não deu para ler. */
function lerCorpo(valores) {
    const corpo = {};
    for (const [col, bruto] of valores) {
        const { valor, erro } = lerValor(col, bruto);
        if (erro) return { erro };
        if (valor !== undefined) colocar(corpo, col.chave, valor);
    }
    return { corpo };
}

/**
 * Linhas de uma aba: { linhas: [{ aba, linha, corpo } | { aba, linha, erro }], problemas }.
 * Linhas vazias e a linha EXEMPLO são puladas. Falta de coluna obrigatória recusa a aba.
 */
function lerAba(planilha, colunas) {
    const aba = planilha.name;
    const porNumero = new Map();
    planilha.getRow(1).eachCell((celula, numero) => {
        const col = colunas.find((c) => chaveDoTitulo(c.rotulo) === chaveDoTitulo(valorDaCelula(celula)));
        if (col) porNumero.set(numero, col);
    });
    const encontradas = new Set([...porNumero.values()].map((col) => col.chave));
    const faltando = colunas.filter((col) => col.obrigatorio && !encontradas.has(col.chave));
    if (faltando.length) {
        const nomes = faltando.map((col) => `"${col.rotulo}"`).join(', ');
        return { linhas: [], problemas: [{ aba, linha: 1, mensagem: `Faltam colunas obrigatórias: ${nomes}. Use a planilha modelo sem mudar os títulos.` }] };
    }

    const linhas = [];
    planilha.eachRow({ includeEmpty: false }, (linha, numero) => {
        if (numero === 1) return;
        const valores = [...porNumero].map(([n, col]) => [col, valorDaCelula(linha.getCell(n))]);
        if (valores.every(([, valor]) => valor === null)) return;
        const nome = valores.find(([col]) => col.chave === 'nome')?.[1];
        if (normalizar(nome).startsWith(MARCA_EXEMPLO)) return;

        linhas.push({ aba, linha: numero, ...lerCorpo(valores) });
    });
    return { linhas, problemas: [] };
}

/** Abre o .xlsx com segurança (tamanho descompactado limitado; fórmulas não são executadas). */
async function abrirPlanilha(buffer) {
    const tamanho = tamanhoDescompactado(buffer);
    if (tamanho === null) throw erroDeNegocio(400, ARQUIVO_INVALIDO);
    if (tamanho > LIMITE_DESCOMPACTADO) throw erroDeNegocio(400, 'A planilha é grande demais. Divida em arquivos menores.');
    const pasta = new ExcelJS.Workbook();
    try {
        await pasta.xlsx.load(await semNotas(buffer));
    } catch (erro) {
        throw Object.assign(erroDeNegocio(400, ARQUIVO_INVALIDO), { cause: erro });
    }
    return pasta;
}

/** Se a planilha é o modelo do outro tipo (o título das instruções diz "planilha de produtos" ou "de serviços"). */
const ehModeloDe = (pasta, tipo) => normalizar(valorDaCelula(pasta.worksheets[0]?.getCell('A1'))).includes(`planilha de ${tipo}`);

const MODELO_TROCADO = {
    produtos: 'Esta é a planilha de serviços. Para cadastrar serviços, use "Importar planilha" em Meus Serviços.',
    servicos: 'Esta é a planilha de produtos. Para cadastrar produtos, use "Importar planilha" em Meus Produtos.'
};

function conferirLimite(linhas, tipo) {
    if (linhas.length > LIMITE_LINHAS) {
        throw erroDeNegocio(400, `A planilha tem ${linhas.length} ${tipo}; o limite é ${LIMITE_LINHAS} por arquivo. Divida em arquivos menores.`);
    }
}

const onde = ({ aba, linha }) => ({ aba, linha });

// ---------- Conferência (sem banco: testável)

const chaveSku = (sku) => String(sku).toLowerCase();
const chaveProduto = (p) => [normalizar(p.nome), normalizar(p.marca), Number(p.conteudo_valor), p.conteudo_unidade].join('|');

/**
 * Produtos prontos para gravar, problemas (a linha não entra) e avisos (entra, mas confira).
 * `existentes`: produtos da loja ({ nome, marca, conteudo_valor, conteudo_unidade, codigo_barras, sku }).
 */
function conferirProdutos(linhas, existentes, problemas = []) {
    const prontos = [];
    const avisos = [];
    const skus = new Map(existentes.filter((p) => p.sku).map((p) => [chaveSku(p.sku), null]));
    const codigos = new Map(existentes.filter((p) => p.codigo_barras).map((p) => [p.codigo_barras, null]));
    const iguais = new Set(existentes.map(chaveProduto));

    for (const item of linhas) {
        if (item.erro) {
            problemas.push({ ...onde(item), mensagem: item.erro });
            continue;
        }
        // Confere como produto ativo (preço maior que zero) e grava inativo: falta a foto.
        const { produto, erro } = produtoNovoParaGravar({ ...item.corpo, categoria_id: item.categoria.id, ativo: 1 }, item.categoria);
        if (erro) {
            problemas.push({ ...onde(item), mensagem: erro });
            continue;
        }

        if (produto.sku) {
            const chave = chaveSku(produto.sku);
            if (skus.has(chave)) {
                const outra = skus.get(chave);
                const mensagem = outra
                    ? `O SKU "${produto.sku}" se repete na planilha (aba ${outra.aba}, linha ${outra.linha}).`
                    : `O SKU "${produto.sku}" já está em outro produto da sua loja.`;
                problemas.push({ ...onde(item), mensagem });
                continue;
            }
            skus.set(chave, onde(item));
        }

        if (produto.codigo_barras) {
            if (codigos.has(produto.codigo_barras)) {
                const outra = codigos.get(produto.codigo_barras);
                avisos.push({ ...onde(item), mensagem: outra ? `Código de barras repetido na planilha (aba ${outra.aba}, linha ${outra.linha}).` : 'Já existe um produto com este código de barras na sua loja.' });
            } else {
                codigos.set(produto.codigo_barras, onde(item));
            }
        }
        if (iguais.has(chaveProduto(produto))) {
            avisos.push({ ...onde(item), mensagem: 'Parece repetido: já existe um produto com o mesmo nome, marca e conteúdo.' });
        }
        iguais.add(chaveProduto(produto));

        prontos.push({ ...onde(item), produto: { ...produto, ativo: 0 } });
    }
    return { prontos, problemas, avisos };
}

/** Serviços prontos, problemas e avisos (nome repetido na loja ou na planilha). */
function conferirServicos(linhas, existentes, problemas = []) {
    const prontos = [];
    const avisos = [];
    const nomes = new Set(existentes.map((s) => normalizar(s.nome)));
    for (const item of linhas) {
        if (item.erro) {
            problemas.push({ ...onde(item), mensagem: item.erro });
            continue;
        }
        const { servico, erro } = servicoNovoParaGravar({ ...item.corpo, ativo: 1 });
        if (erro) {
            problemas.push({ ...onde(item), mensagem: erro });
            continue;
        }
        const nome = normalizar(servico.nome);
        if (nomes.has(nome)) avisos.push({ ...onde(item), mensagem: 'Parece repetido: já existe um serviço com este nome.' });
        nomes.add(nome);
        prontos.push({ ...onde(item), servico });
    }
    return { prontos, problemas, avisos };
}

// ---------- Análise (arquivo + banco)

async function analisarProdutos(buffer, lojaId) {
    const pasta = await abrirPlanilha(buffer);
    const categorias = await consultar('SELECT id, nome, slug FROM categorias_produto ORDER BY ordem, id');
    const linhas = [];
    const problemas = [];
    let abasDoModelo = 0;
    for (const planilha of pasta.worksheets) {
        const categoria = categorias.find((c) => normalizar(nomeDaAba(c.nome)) === normalizar(planilha.name));
        if (!categoria) continue;
        abasDoModelo += 1;
        const lida = lerAba(planilha, colunasDoProduto(categoria.slug));
        problemas.push(...lida.problemas);
        linhas.push(...lida.linhas.map((linha) => ({ ...linha, categoria })));
    }
    if (!abasDoModelo && ehModeloDe(pasta, 'servicos')) throw erroDeNegocio(400, MODELO_TROCADO.produtos);
    if (!abasDoModelo) throw erroDeNegocio(400, 'Não encontramos as abas de categoria do modelo. Baixe a planilha modelo e preencha nela.');
    conferirLimite(linhas, 'produtos');

    const existentes = await consultar('SELECT nome, marca, conteudo_valor, conteudo_unidade, codigo_barras, sku FROM produtos WHERE loja_id = ?', [lojaId]);
    return conferirProdutos(linhas, existentes, problemas);
}

async function analisarServicos(buffer, lojaId) {
    const pasta = await abrirPlanilha(buffer);
    const planilha = pasta.worksheets.find((p) => normalizar(p.name) === normalizar(ABA_SERVICOS));
    if (!planilha && ehModeloDe(pasta, 'produtos')) throw erroDeNegocio(400, MODELO_TROCADO.servicos);
    if (!planilha) throw erroDeNegocio(400, 'Não encontramos a aba "Serviços" do modelo. Baixe a planilha modelo e preencha nela.');
    const { linhas, problemas } = lerAba(planilha, COLUNAS_SERVICO);
    conferirLimite(linhas, 'serviços');

    const existentes = await consultar('SELECT nome FROM servicos WHERE loja_id = ?', [lojaId]);
    return conferirServicos(linhas, existentes, problemas);
}

// ---------- Modelo para baixar

const VERDE = 'FF0E5617';
const CINZA = 'FF6B7280';

const exemploDaColuna = (col) => {
    switch (col.chave) {
        case 'nome': return 'EXEMPLO (esta linha não é importada)';
        case 'sku': return 'ABC-123';
        case 'preco': return 129.9;
        case 'estoque': return 10;
        case 'marca': return 'Marca do produto';
        case 'conteudo_valor': return 15;
        case 'conteudo_unidade': return 'kg';
        case 'duracao_min': return 60;
        default: break;
    }
    if (col.tipo === 'multipla') return col.opcoes.slice(0, 2).join(', ');
    if (col.tipo === 'opcao') return col.opcoes[0];
    if (col.tipo === 'sim_nao') return 'Não';
    return col.exemplo ? col.exemplo.replace(/^Ex\.:\s*/, '') : null;
};

/** Aba com os títulos, a linha EXEMPLO, listas suspensas e dicas nos títulos. */
function montarAba(pasta, nome, colunas) {
    const planilha = pasta.addWorksheet(nome, { views: [{ state: 'frozen', ySplit: 1 }] });
    planilha.columns = colunas.map((col) => ({
        header: tituloDaColuna(col),
        width: col.largura ?? Math.max(14, tituloDaColuna(col).length + 2),
        // Códigos como texto: o Excel não come os zeros à esquerda nem vira notação científica.
        style: col.tipo === 'codigo' ? { numFmt: '@' } : {}
    }));
    const titulos = planilha.getRow(1);
    titulos.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    titulos.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: VERDE } };
    titulos.alignment = { vertical: 'middle', wrapText: true };
    titulos.height = 32;

    const exemplo = planilha.addRow(colunas.map(exemploDaColuna));
    exemplo.font = { italic: true, color: { argb: CINZA } };

    colunas.forEach((col, i) => {
        const letra = planilha.getColumn(i + 1).letter;
        const intervalo = `${letra}2:${letra}${LINHAS_COM_LISTA}`;
        if (col.tipo === 'multipla') {
            titulos.getCell(i + 1).note = `Uma ou mais, separadas por vírgula: ${col.opcoes.join(', ')}`;
        } else if (['opcao', 'unidade', 'sim_nao'].includes(col.tipo)) {
            const opcoes = col.tipo === 'sim_nao' ? ['Sim', 'Não'] : col.opcoes;
            planilha.dataValidations.add(intervalo, {
                type: 'list',
                allowBlank: true,
                formulae: [`"${opcoes.join(',')}"`],
                showErrorMessage: true,
                errorTitle: col.rotulo,
                error: `Escolha uma opção da lista: ${opcoes.join(', ')}.`
            });
        }
    });
    return planilha;
}

function montarInstrucoes(pasta, linhas) {
    const planilha = pasta.addWorksheet('Instruções');
    planilha.getColumn(1).width = 120;
    linhas.forEach((texto, i) => {
        const linha = planilha.addRow([texto]);
        linha.alignment = { wrapText: true, vertical: 'top' };
        if (i === 0) linha.font = { bold: true, size: 14, color: { argb: VERDE } };
    });
}

const opcoesDe = (campos) => campos
    .filter((campo) => campo.tipo === 'multipla')
    .map((campo) => `   • ${campo.rotulo}: ${campo.opcoes.join(', ')}`);

async function modeloDeProdutos() {
    const categorias = await consultar('SELECT id, nome, slug FROM categorias_produto ORDER BY ordem, id');
    const pasta = new ExcelJS.Workbook();
    const multiplas = new Map();
    for (const categoria of categorias) {
        for (const campo of camposDoProduto(categoria.slug)) if (campo.tipo === 'multipla') multiplas.set(campo.id, campo);
    }
    montarInstrucoes(pasta, [
        'Como preencher a planilha de produtos PetCare',
        '1. Cada aba é uma categoria. Coloque cada produto na aba da categoria dele, um produto por linha.',
        '2. As colunas com * são obrigatórias. As outras podem ficar em branco (só o que for preenchido aparece na loja).',
        '3. A linha EXEMPLO não é importada: pode apagar ou deixar.',
        '4. Nas colunas de várias opções, escreva uma ou mais separadas por vírgula (ex.: Cachorro, Gato). Opções aceitas:',
        ...opcoesDe([...multiplas.values()]),
        '5. Preços, conteúdo e medidas aceitam vírgula ou ponto (ex.: 129,90). Peso em kg, medidas em cm e níveis de garantia em g/kg.',
        '6. Código interno (SKU) é opcional e não pode se repetir na sua loja. Ele vai servir para atualizar preço e estoque pela planilha no futuro.',
        '7. Não mude os nomes das abas nem os títulos das colunas.',
        `8. Até ${LIMITE_LINHAS} produtos por arquivo.`,
        '9. Os produtos entram INATIVOS: em Meus Produtos, adicione uma foto em cada um e ative.'
    ]);
    for (const categoria of categorias) montarAba(pasta, nomeDaAba(categoria.nome), colunasDoProduto(categoria.slug));
    return pasta.xlsx.writeBuffer();
}

async function modeloDeServicos() {
    const pasta = new ExcelJS.Workbook();
    montarInstrucoes(pasta, [
        'Como preencher a planilha de serviços PetCare',
        '1. Na aba Serviços, um serviço por linha.',
        '2. As colunas com * são obrigatórias. As outras podem ficar em branco.',
        '3. A linha EXEMPLO não é importada: pode apagar ou deixar.',
        '4. Nas colunas de várias opções, escreva uma ou mais separadas por vírgula (ex.: Cachorro, Gato). Opções aceitas:',
        ...opcoesDe(CAMPOS_SERVICO),
        '5. Preço aceita vírgula ou ponto (ex.: 49,90). Duração em minutos (de 1 a 1440).',
        '6. Não mude o nome da aba nem os títulos das colunas.',
        `7. Até ${LIMITE_LINHAS} serviços por arquivo.`,
        '8. Os serviços entram ativos. Sem foto, os clientes veem a logo da loja; a foto pode ser adicionada depois em Meus Serviços.'
    ]);
    montarAba(pasta, ABA_SERVICOS, COLUNAS_SERVICO);
    return pasta.xlsx.writeBuffer();
}

module.exports = {
    LIMITE_LINHAS,
    analisarProdutos,
    analisarServicos,
    conferirProdutos,
    conferirServicos,
    modeloDeProdutos,
    modeloDeServicos
};
