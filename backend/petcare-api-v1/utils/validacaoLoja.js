const LIMITES = {
    nome_fantasia: 100,
    razao_social: 255,
    cnpj: 18,
    telefone: 20,
    cidade: 100,
    uf: 2,
    endereco: 255,
    cep: 9,
    descricao: 1000
};

function textoOpcional(valor, limite) {
    if (valor === undefined || valor === null) return null;
    if (typeof valor !== 'string') return undefined;
    const texto = valor.trim();
    return texto.length ? texto.slice(0, limite) : null;
}

const somenteDigitos = (valor) => String(valor ?? '').replace(/\D/g, '');

/** CNPJ com 14 dígitos e dígitos verificadores corretos (aceita com ou sem máscara). */
function cnpjValido(valor) {
    const cnpj = somenteDigitos(valor);
    if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;

    const digito = (base) => {
        let peso = base.length - 7;
        let soma = 0;
        for (const numero of base) {
            soma += Number(numero) * peso--;
            if (peso < 2) peso = 9;
        }
        const resto = soma % 11;
        return resto < 2 ? 0 : 11 - resto;
    };

    const primeiro = digito(cnpj.slice(0, 12));
    const segundo = digito(cnpj.slice(0, 12) + primeiro);
    return cnpj.endsWith(`${primeiro}${segundo}`);
}

/**
 * Valida e normaliza os dados de uma loja enviados pelo lojista.
 * Retorna { loja } ou { erro } com mensagem para o usuário.
 */
function validarDadosLoja(dados) {
    const loja = {};
    for (const [campo, limite] of Object.entries(LIMITES)) {
        loja[campo] = textoOpcional(dados[campo], limite);
        if (loja[campo] === undefined) return { erro: `O campo ${campo} é inválido.` };
    }
    if (!loja.nome_fantasia) return { erro: 'O nome fantasia é obrigatório.' };
    if (loja.uf) {
        loja.uf = loja.uf.toUpperCase();
        if (!/^[A-Z]{2}$/.test(loja.uf)) return { erro: 'Informe uma UF válida com duas letras.' };
    }
    if (loja.cnpj && !cnpjValido(loja.cnpj)) return { erro: 'Informe um CNPJ válido.' };
    loja.entrega_ativa = dados.entrega_ativa === true || dados.entrega_ativa === 1 || dados.entrega_ativa === '1';
    for (const [campo, regra] of Object.entries(REGRAS_ENTREGA)) {
        const valor = Number(dados[campo] ?? regra.padrao);
        if (!Number.isFinite(valor) || valor < regra.minimo || valor > regra.maximo) return { erro: regra.erro };
        loja[campo] = Math.round(valor * 100) / 100;
    }
    return { loja };
}

// Frete = taxa fixa + valor por km × distância, até o raio. Limites evitam valores digitados por engano.
const REGRAS_ENTREGA = {
    taxa_entrega_fixa: { padrao: 0, minimo: 0, maximo: 500, erro: 'A taxa fixa da entrega deve ficar entre R$ 0 e R$ 500.' },
    taxa_entrega_por_km: { padrao: 0, minimo: 0, maximo: 50, erro: 'O valor por km deve ficar entre R$ 0 e R$ 50.' },
    raio_entrega_km: { padrao: 10, minimo: 0.5, maximo: 100, erro: 'A distância máxima de entrega deve ficar entre 0,5 e 100 km.' }
};

module.exports = { validarDadosLoja, cnpjValido, somenteDigitos };
