// Regras da lista de produtos e serviços do lojista (sem React), testadas em catalogoLojista.test.js.
import { normalizarTexto } from "./formatadores.js";

/** Itens cujo nome contém o texto buscado, sem diferenciar acentos e maiúsculas. */
export function filtrarPorNome(itens, busca) {
  const termo = normalizarTexto(String(busca ?? "").trim());
  return termo ? itens.filter((item) => normalizarTexto(String(item.nome ?? "")).includes(termo)) : itens;
}

/** Selo do item: "inativo"; "sem_estoque" (produto ativo esgotado na vitrine); ou "ativo". */
export function seloDoItem(item, { controlaEstoque = false } = {}) {
  if (!Number(item.ativo)) return "inativo";
  if (controlaEstoque && Number(item.estoque) <= 0) return "sem_estoque";
  return "ativo";
}
