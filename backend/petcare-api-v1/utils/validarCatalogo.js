/*
 * Campos de produto e serviço do lojista, conferidos na criação e na edição
 * (a edição grava todos os campos de novo). Preço zero deixava o item "de
 * graça" na vitrine e o Mercado Pago recusa cobrança sem valor.
 */
const { CAMPOS_SERVICO, UNIDADES_CONTEUDO, camposDoProduto } = require('../Config/fichaTecnica');
const { normalizarFicha } = require('./fichaTecnica');

const PRECO_MAXIMO = 1000000;
const DURACAO_MAXIMA_MIN = 24 * 60;

const vazio = (valor) => valor === '' || valor === null || valor === undefined;
const numero = (valor) => (vazio(valor) ? NaN : Number(valor));
// Até 2 casas decimais. Compara com folga: em ponto flutuante 79.9 * 100 é 7990.000000000001.
const emCentavos = (valor) => Math.abs(Math.round(valor * 100) - valor * 100) < 1e-6;

/**
 * Preço em reais com até 2 casas. Item ativo precisa de preço maior que zero; um
 * inativo (fora da vitrine) pode ficar com zero, para a loja conseguir desativá-lo.
 */
function precoValido(valor, ativo) {
    const preco = numero(valor);
    const minimoOk = Number(ativo ?? 1) === 0 ? preco >= 0 : preco > 0;
    return Number.isFinite(preco) && minimoOk && preco <= PRECO_MAXIMO && emCentavos(preco);
}

/** Data 'AAAA-MM-DD' que existe no calendário. */
function dataValida(texto) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
    const data = new Date(`${texto}T00:00:00Z`);
    return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === texto;
}

/**
 * Promoção opcional: preço promocional maior que zero e menor que o normal; a data de fim
 * (último dia que vale) é opcional e só faz sentido com o preço promocional.
 */
function problemaNaPromocao({ preco, preco_promocional: promocional, promocao_ate: ate }) {
    if (vazio(promocional)) {
        return vazio(ate) ? null : 'Informe o preço promocional para definir até quando ele vale.';
    }
    const valor = numero(promocional);
    if (!Number.isFinite(valor) || valor <= 0 || !emCentavos(valor)) return 'Informe um preço promocional maior que zero (ex.: 9,90).';
    if (valor >= numero(preco)) return 'O preço promocional precisa ser menor que o preço normal.';
    if (!vazio(ate) && !dataValida(String(ate))) return 'Informe uma data válida para o fim da promoção.';
    return null;
}

/** Id de categoria no formato certo (se ela existe, o controller confere no banco). */
const categoriaNoFormato = (valor) => Number.isInteger(numero(valor)) && numero(valor) > 0;

/**
 * Mensagem do primeiro problema encontrado, ou null quando está tudo certo.
 * Na edição (exigirEstoque e exigirCategoria false) estoque e categoria podem ficar de fora
 * (categoria vazia também): a loja mantém os atuais. Enviada, a categoria precisa ser válida.
 */
function validarProduto(produto, { exigirEstoque = true, exigirCategoria = true } = {}) {
    const { nome, preco, estoque, ativo, categoria_id: categoria } = produto;
    if (!String(nome ?? '').trim()) return 'Informe o nome do produto.';
    if ((!vazio(categoria) || exigirCategoria) && !categoriaNoFormato(categoria)) return 'Escolha a categoria do produto.';
    if (!precoValido(preco, ativo)) return 'Informe um preço maior que zero (ex.: 12,90).';
    // Obrigatório no cadastro: sem estoque o produto não aparece na vitrine nem pode ser comprado.
    if (estoque !== undefined || exigirEstoque) {
        const quantidade = numero(estoque);
        if (!Number.isInteger(quantidade) || quantidade < 0) return 'Informe o estoque: um número inteiro, zero ou maior.';
    }
    return problemaNaPromocao(produto);
}

/**
 * Promoção no formato do banco. Campo ausente (undefined) não entra: a edição mantém a atual;
 * preço promocional vazio tira a promoção (e a data junto).
 */
function promocaoParaGravar({ preco_promocional: promocional, promocao_ate: ate }) {
    if (promocional === undefined) return {};
    if (vazio(promocional)) return { preco_promocional: null, promocao_ate: null };
    return { preco_promocional: numero(promocional), promocao_ate: vazio(ate) ? null : String(ate) };
}

const UNIDADES = UNIDADES_CONTEUDO.map((unidade) => unidade.id);
const TAMANHO_MARCA = 80;
// SKU (código interno da loja): letras, números, ponto, hífen, barra e sublinhado.
const FORMATO_SKU = /^[A-Za-z0-9._/-]{1,40}$/;

/** Número maior que zero, até o máximo e com até `casas` decimais. */
function medidaValida(valor, maximo, casas) {
    const n = numero(valor);
    const fator = 10 ** casas;
    return Number.isFinite(n) && n > 0 && n <= maximo && Math.abs(Math.round(n * fator) - n * fator) < 1e-6;
}

/** Código de barras GTIN (EAN-8, UPC-12, EAN-13 ou GTIN-14) com o dígito verificador certo. */
function codigoBarrasValido(texto) {
    if (!/^(\d{8}|\d{12,14})$/.test(texto)) return false;
    const digitos = [...texto].map(Number);
    const verificador = digitos.pop();
    const soma = digitos.reverse().reduce((total, d, i) => total + d * (i % 2 === 0 ? 3 : 1), 0);
    return (10 - (soma % 10)) % 10 === verificador;
}

// Medidas opcionais: [campo, máximo, casas decimais, mensagem].
const MEDIDAS = [
    ['peso_kg', 1000, 3, 'Informe o peso em kg (ex.: 15 ou 0,350).'],
    ['altura_cm', 500, 1, 'Informe a altura em cm (ex.: 30).'],
    ['largura_cm', 500, 1, 'Informe a largura em cm (ex.: 20).'],
    ['comprimento_cm', 500, 1, 'Informe o comprimento em cm (ex.: 10).']
];

/**
 * Campos comuns da ficha do produto prontos para gravar ({ dados }) ou { erro }.
 * Marca e conteúdo são obrigatórios no cadastro; na edição, vazios mantêm os atuais
 * (como a categoria). Os opcionais (SKU, código de barras e medidas): ausente mantém, vazio apaga.
 */
function fichaComumDoProduto(produto, { cadastro = true } = {}) {
    const dados = {};
    const { marca, conteudo_valor: valor, conteudo_unidade: unidade, codigo_barras: codigo } = produto;

    if (!vazio(marca) || cadastro) {
        const texto = String(marca ?? '').trim();
        if (!texto || texto.length > TAMANHO_MARCA) return { erro: `Informe a marca do produto (até ${TAMANHO_MARCA} caracteres).` };
        dados.marca = texto;
    }

    if (!vazio(valor) || !vazio(unidade) || cadastro) {
        if (!medidaValida(valor, 100000, 2)) return { erro: 'Informe o conteúdo da embalagem (ex.: 15 kg, 500 ml ou 1 unidade).' };
        if (!UNIDADES.includes(unidade)) return { erro: 'Escolha a unidade do conteúdo (g, kg, ml, L ou unidade).' };
        Object.assign(dados, { conteudo_valor: numero(valor), conteudo_unidade: unidade });
    }

    if (produto.sku !== undefined) {
        const sku = String(produto.sku ?? '').trim();
        if (sku && !FORMATO_SKU.test(sku)) return { erro: 'Código interno (SKU): use até 40 letras, números, ponto, hífen, barra ou sublinhado, sem espaços.' };
        dados.sku = sku || null;
    }

    if (codigo !== undefined) {
        const texto = String(codigo ?? '').replace(/\s/g, '');
        if (texto && !codigoBarrasValido(texto)) return { erro: 'Código de barras inválido: confira os números da embalagem (8, 12, 13 ou 14 dígitos).' };
        dados.codigo_barras = texto || null;
    }

    for (const [campo, maximo, casas, mensagem] of MEDIDAS) {
        if (produto[campo] === undefined) continue;
        if (vazio(produto[campo])) {
            dados[campo] = null;
        } else if (medidaValida(produto[campo], maximo, casas)) {
            dados[campo] = numero(produto[campo]);
        } else {
            return { erro: mensagem };
        }
    }

    return { dados };
}

/**
 * Produto novo pronto para gravar ({ produto }) ou { erro }: as mesmas regras no cadastro pela
 * tela e na importação por planilha. `categoria` ({ id, slug }) já foi conferida no banco.
 */
function produtoNovoParaGravar(corpo, categoria) {
    const problema = validarProduto(corpo);
    if (problema) return { erro: problema };
    const comum = fichaComumDoProduto(corpo);
    if (comum.erro) return comum;
    // Sem ficha, as espécies (obrigatórias) faltam e o cadastro é recusado.
    const ficha = normalizarFicha(corpo.ficha ?? {}, camposDoProduto(categoria?.slug));
    if (ficha.erro) return ficha;

    const { nome, descricao, preco, estoque, ativo } = corpo;
    return {
        produto: {
            nome,
            descricao,
            preco,
            ...promocaoParaGravar(corpo),
            estoque,
            ativo: ativo ?? 1,
            categoria_id: Number(corpo.categoria_id),
            ...comum.dados,
            ficha: JSON.stringify(ficha.ficha)
        }
    };
}

/** Serviço novo pronto para gravar ({ servico }) ou { erro } (tela e planilha). */
function servicoNovoParaGravar(corpo) {
    const problema = validarServico(corpo);
    if (problema) return { erro: problema };
    const ficha = normalizarFicha(corpo.ficha ?? {}, CAMPOS_SERVICO);
    if (ficha.erro) return ficha;
    const { nome, descricao, preco, duracao_min, ativo } = corpo;
    return { servico: { nome, descricao, preco, duracao_min, ativo: ativo ?? 1, ficha: JSON.stringify(ficha.ficha) } };
}

function validarServico({ nome, preco, duracao_min: duracao, ativo }) {
    if (!String(nome ?? '').trim()) return 'Informe o nome do serviço.';
    if (!precoValido(preco, ativo)) return 'Informe um preço maior que zero (ex.: 49,90).';
    const minutos = numero(duracao);
    if (!Number.isInteger(minutos) || minutos < 1 || minutos > DURACAO_MAXIMA_MIN) return 'Informe a duração em minutos (de 1 a 1440).';
    return null;
}

module.exports = {
    validarProduto,
    validarServico,
    promocaoParaGravar,
    fichaComumDoProduto,
    codigoBarrasValido,
    produtoNovoParaGravar,
    servicoNovoParaGravar
};
