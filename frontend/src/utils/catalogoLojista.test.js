import assert from "node:assert/strict";
import test from "node:test";
import { filtrarPorNome, seloDoItem } from "./catalogoLojista.js";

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
