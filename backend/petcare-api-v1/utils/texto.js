/** Texto para comparação: sem acentos, minúsculo e com espaços simples. */
function normalizarTexto(valor) {
    return String(valor ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

module.exports = { normalizarTexto };
