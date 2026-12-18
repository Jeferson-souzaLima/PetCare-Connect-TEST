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

/** Produto sem o campo estoque: o servidor mantém o atual (as vendas podem tê-lo mudado). */
export function semEstoque(produto) {
  const { estoque: _estoque, ...resto } = produto;
  return resto;
}

/**
 * Dados da edição do produto: o estoque só vai quando o lojista mudou o número.
 * Assim, salvar só o preço não desfaz as baixas das vendas feitas com a tela aberta.
 */
export function dadosDaEdicao(form, original) {
  return String(form.estoque ?? "") === String(original.estoque ?? "") ? semEstoque(form) : form;
}

/** Filtros da lista de produtos do lojista (pelo selo de cada item). */
export const FILTROS_PRODUTO = [
  { id: "todos", rotulo: "Todos" },
  { id: "ativo", rotulo: "Ativos" },
  { id: "sem_estoque", rotulo: "Sem estoque" },
  { id: "inativo", rotulo: "Inativos" },
];

/** Filtros da lista de serviços do lojista (serviço não tem estoque). */
export const FILTROS_SERVICO = FILTROS_PRODUTO.filter((filtro) => filtro.id !== "sem_estoque");

/** Filtro da URL, se for um da lista; senão "todos". */
export function filtroValido(filtros, filtro) {
  return filtros.some((f) => f.id === filtro) ? filtro : "todos";
}

/** Itens com o selo do filtro ("todos" ou filtro desconhecido: todos os itens). */
export function filtrarPorSelo(itens, filtro, opcoes) {
  if (!FILTROS_PRODUTO.some((f) => f.id === filtro && f.id !== "todos")) return itens;
  return itens.filter((item) => seloDoItem(item, opcoes) === filtro);
}

/** Quantos itens cabem em cada filtro: { todos, ativo, sem_estoque, inativo }. */
export function contarPorSelo(itens, opcoes) {
  const contagem = { todos: itens.length, ativo: 0, sem_estoque: 0, inativo: 0 };
  for (const item of itens) contagem[seloDoItem(item, opcoes)] += 1;
  return contagem;
}
