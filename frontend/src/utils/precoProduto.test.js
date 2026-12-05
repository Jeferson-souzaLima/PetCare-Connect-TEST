import assert from "node:assert/strict";
import test from "node:test";
import { descontoPercentual, emPromocao } from "./precoProduto.js";

test("emPromocao: só com preço original maior que o de hoje", () => {
  assert.equal(emPromocao({ preco: "79.90", preco_original: "100.00" }), true);
  assert.equal(emPromocao({ preco: "100.00", preco_original: null }), false);
  assert.equal(emPromocao({ preco: "100.00" }), false);
  assert.equal(emPromocao({ preco: "100.00", preco_original: "100.00" }), false);
  assert.equal(emPromocao(null), false);
});

test("descontoPercentual: arredondado; sem promoção é null", () => {
  assert.equal(descontoPercentual({ preco: "71.90", preco_original: "89.90" }), 20);
  assert.equal(descontoPercentual({ preco: "84.90", preco_original: "99.90" }), 15);
  assert.equal(descontoPercentual({ preco: "99.80", preco_original: "100.00" }), null, "menos de 0,5% não vira selo de 0%");
  assert.equal(descontoPercentual({ preco: "50" }), null);
});
