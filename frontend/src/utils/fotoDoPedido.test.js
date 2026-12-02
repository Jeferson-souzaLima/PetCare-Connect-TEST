import assert from "node:assert/strict";
import test from "node:test";
import { fotoDoPedido } from "./fotoDoPedido.js";

test("fotoDoPedido: um produto mostra a foto dele; mais de um (ou sem foto), a sacola (null)", () => {
  assert.equal(fotoDoPedido({ itens: [{ imagem: "produtos/racao.webp", quantidade: 3 }] }), "produtos/racao.webp");
  assert.equal(fotoDoPedido({ itens: [{ imagem: "a.webp" }, { imagem: "b.webp" }] }), null);
  assert.equal(fotoDoPedido({ itens: [{ imagem: null }] }), null);
  assert.equal(fotoDoPedido({}), null);
});
