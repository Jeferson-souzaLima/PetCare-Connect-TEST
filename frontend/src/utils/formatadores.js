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

/** Sem acento e em minúsculas, para comparar textos digitados (ex.: "Ração" e "racao"). */
export function normalizarTexto(texto) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
