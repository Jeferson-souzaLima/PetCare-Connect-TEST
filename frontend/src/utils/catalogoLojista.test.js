import assert from "node:assert/strict";
import test from "node:test";
import { contarPorSelo, dadosDaEdicao, FILTROS_SERVICO, filtrarPorNome, filtrarPorSelo, filtroValido, seloDoItem, semEstoque } from "./catalogoLojista.js";

test("filtrarPorNome: ignora acentos e maiúsculas; busca vazia mostra tudo", () => {
  const itens = [{ nome: "Ração Origens" }, { nome: "Coleira" }];
  assert.deepEqual(filtrarPorNome(itens, "RACAO").map((i) => i.nome), ["Ração Origens"]);
  assert.equal(filtrarPorNome(itens, "  ").length, 2);
});

test("seloDoItem: inativo, sem estoque (só produto) e ativo", () => {
  assert.equal(seloDoItem({ ativo: 0, estoque: 5 }, { controlaEstoque: true }), "inativo");
  assert.equal(seloDoItem({ ativo: 1, estoque: 0 }, { controlaEstoque: true }), "sem_estoque");
  assert.equal(seloDoItem({ ativo: 1, estoque: 3 }, { controlaEstoque: true }), "ativo");
  assert.equal(seloDoItem({ ativo: 1 }), "ativo", "serviço não tem estoque");
});

test("filtrarPorSelo e contarPorSelo: ativos, sem estoque e inativos", () => {
  const itens = [
    { id: 1, ativo: 1, estoque: 4 },
    { id: 2, ativo: 1, estoque: 0 },
    { id: 3, ativo: 0, estoque: 0 },
    { id: 4, ativo: 1, estoque: null },
  ];
  const opcoes = { controlaEstoque: true };
  assert.deepEqual(filtrarPorSelo(itens, "sem_estoque", opcoes).map((i) => i.id), [2, 4]);
  assert.deepEqual(filtrarPorSelo(itens, "inativo", opcoes).map((i) => i.id), [3], "inativo conta como inativo, mesmo zerado");
  assert.equal(filtrarPorSelo(itens, "todos", opcoes).length, 4);
  assert.equal(filtrarPorSelo(itens, "qualquer", opcoes).length, 4, "filtro desconhecido mostra tudo");
  assert.deepEqual(contarPorSelo(itens, opcoes), { todos: 4, ativo: 1, sem_estoque: 2, inativo: 1 });
});

test("dadosDaEdicao: estoque só vai quando o lojista mudou o número", () => {
  const original = { id: 1, nome: "Ração", preco: "10.00", estoque: 5, ativo: 1 };
  assert.equal("estoque" in dadosDaEdicao({ ...original, preco: "12.00" }, original), false, "só o preço mudou");
  assert.equal(dadosDaEdicao({ ...original, estoque: "5" }, original).estoque, undefined, "mesmo número digitado");
  assert.equal(dadosDaEdicao({ ...original, estoque: "8" }, original).estoque, "8");
  assert.equal(dadosDaEdicao({ ...original, estoque: "0" }, original).estoque, "0", "zerar também é mudança");
  assert.deepEqual(semEstoque(original), { id: 1, nome: "Ração", preco: "10.00", ativo: 1 });
});

test("serviços: filtros sem estoque e filtro da URL desconhecido vira Todos", () => {
  assert.deepEqual(FILTROS_SERVICO.map((f) => f.id), ["todos", "ativo", "inativo"]);
  assert.equal(filtroValido(FILTROS_SERVICO, "inativo"), "inativo");
  assert.equal(filtroValido(FILTROS_SERVICO, "sem_estoque"), "todos");
  assert.equal(filtroValido(FILTROS_SERVICO, null), "todos");
  const servicos = [{ id: 1, ativo: 1 }, { id: 2, ativo: 0 }, { id: 3, ativo: "1" }];
  assert.deepEqual(filtrarPorSelo(servicos, "ativo").map((s) => s.id), [1, 3]);
  assert.deepEqual(contarPorSelo(servicos), { todos: 3, ativo: 2, sem_estoque: 0, inativo: 1 });
});
