/** Formata um valor numérico como moeda brasileira (R$). */
export function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/**
 * Data "AAAA-MM-DD" no horário do aparelho (o toISOString usaria UTC e, à noite,
 * já daria o dia seguinte).
 */
export function dataLocalISO(data = new Date()) {
  const dois = (numero) => String(numero).padStart(2, "0");
  return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}`;
}

/** Converte uma data "AAAA-MM-DD" (input type=date) para "DD/MM/AAAA". */
export function formatarDataISO(dataISO) {
  return new Date(`${dataISO}T00:00:00`).toLocaleDateString("pt-BR");
}

/** Só a data (ex.: 28/11/2026), ou "data não disponível" quando o valor não é uma data. */
export function formatarData(data) {
  const valor = data ? new Date(data) : null;
  return valor && !Number.isNaN(valor.getTime()) ? valor.toLocaleDateString("pt-BR") : "data não disponível";
}

/** Data e hora curtas (ex.: 03/11/2026 10:47). */
export function formatarDataHora(data) {
  if (!data) {
    return "Não informado";
  }

  return new Date(data).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

/**
 * Descrição digitada pela loja sem as marcas de Markdown (**negrito**, # título,
 * [link](url), listas), que apareciam cruas na tela.
 */
export function textoSemMarkdown(texto) {
  return String(texto || "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+)/gm, "")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(^|[\s(])[*_]([^*_\n]+)[*_](?=[\s).,;:!?]|$)/g, "$1$2")
    .replace(/`([^`]*)`/g, "$1")
    .trim();
}

/** Sem acento e em minúsculas, para comparar textos digitados (ex.: "Ração" e "racao"). */
export function normalizarTexto(texto) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
