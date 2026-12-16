/*
 * Confere a ficha técnica (campo JSON "ficha" de produtos e serviços) contra a lista de
 * campos de Config/fichaTecnica.js. Só os campos da lista entram (os outros são ignorados,
 * como os da categoria anterior quando o lojista troca a categoria) e campo vazio não é gravado.
 */
const TAMANHO_TEXTO = { texto: 120, texto_longo: 2000 };
const NIVEL_MAXIMO = 1000;

const vazio = (valor) => valor === undefined || valor === null || (typeof valor === 'string' && !valor.trim());
const objeto = (valor) => typeof valor === 'object' && valor !== null && !Array.isArray(valor);

/** Números de 0 a 1000 com até 2 casas, por item; devolve null se não veio nenhum. */
function lerNiveis(campo, valor) {
    if (!objeto(valor)) return { erro: `${campo.rotulo}: valores inválidos.` };
    const niveis = {};
    for (const item of campo.itens) {
        const bruto = valor[item.id];
        if (vazio(bruto)) continue;
        const numero = Number(bruto);
        const centesimos = Math.round(numero * 100);
        if (!Number.isFinite(numero) || numero < 0 || numero > NIVEL_MAXIMO || Math.abs(centesimos - numero * 100) > 1e-6) {
            return { erro: `${campo.rotulo}: informe ${item.rotulo.toLowerCase()} entre 0 e ${NIVEL_MAXIMO}.` };
        }
        niveis[item.id] = numero;
    }
    return { valor: Object.keys(niveis).length ? niveis : null };
}

/** Valor do campo pronto para gravar ({ valor }, null = vazio) ou { erro }. */
function lerCampo(campo, valor) {
    const invalido = { erro: `${campo.rotulo}: valor inválido.` };
    switch (campo.tipo) {
        case 'multipla': {
            if (vazio(valor) || (Array.isArray(valor) && valor.length === 0)) return { valor: null };
            if (!Array.isArray(valor) || !valor.every((opcao) => campo.opcoes.includes(opcao))) return invalido;
            // Na ordem da lista e sem repetir.
            return { valor: campo.opcoes.filter((opcao) => valor.includes(opcao)) };
        }
        case 'opcao':
            if (vazio(valor)) return { valor: null };
            return campo.opcoes.includes(valor) ? { valor } : invalido;
        case 'texto':
        case 'texto_longo': {
            if (vazio(valor)) return { valor: null };
            if (typeof valor !== 'string') return invalido;
            const texto = valor.trim();
            const limite = TAMANHO_TEXTO[campo.tipo];
            return texto.length > limite ? { erro: `${campo.rotulo}: use até ${limite} caracteres.` } : { valor: texto };
        }
        case 'sim_nao':
            if (vazio(valor)) return { valor: null };
            return typeof valor === 'boolean' ? { valor } : invalido;
        case 'niveis':
            return vazio(valor) ? { valor: null } : lerNiveis(campo, valor);
        default:
            return invalido;
    }
}

/**
 * Ficha pronta para gravar ({ ficha }) ou { erro } com a mensagem do primeiro problema.
 * Campo obrigatório vazio (as espécies) é erro.
 */
function normalizarFicha(entrada, campos) {
    if (!objeto(entrada)) return { erro: 'Ficha técnica inválida.' };
    const ficha = {};
    for (const campo of campos) {
        const { valor, erro } = lerCampo(campo, entrada[campo.id]);
        if (erro) return { erro };
        if (valor === null) {
            if (campo.obrigatorio) return { erro: `Escolha ao menos uma opção em "${campo.rotulo}".` };
            continue;
        }
        ficha[campo.id] = valor;
    }
    return { ficha };
}

/** Ficha lida do banco: o mysql2 já entrega o JSON como objeto; texto é convertido. */
function fichaDoBanco(valor) {
    if (valor === null || valor === undefined) return null;
    if (typeof valor !== 'string') return valor;
    try {
        return JSON.parse(valor);
    } catch {
        return null;
    }
}

module.exports = { normalizarFicha, fichaDoBanco };
