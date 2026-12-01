import assert from "node:assert/strict";
import test from "node:test";
import { chaveDoFeed, comecaMaisLonge, juntarFeed } from "./feed.js";

test("juntarFeed: produto e serviço com o mesmo id não se anulam; repetidos saem", () => {
  const atuais = [{ tipo: "produto", id: 1 }];
  const novos = [{ tipo: "servico", id: 1 }, { tipo: "produto", id: 1 }, { tipo: "produto", id: 2 }];
  assert.deepEqual(juntarFeed(atuais, novos).map(chaveDoFeed), ["produto-1", "servico-1", "produto-2"]);
  assert.deepEqual(juntarFeed(atuais, undefined), atuais);
});

test("comecaMaisLonge: separador só na passagem de perto para longe", () => {
  const itens = [{ perto: true }, { perto: true }, { perto: false }, { perto: false }];
  assert.deepEqual(itens.map((_, i) => comecaMaisLonge(itens, i)), [false, false, true, false]);
  const semLocal = [{ perto: false }, { perto: false }];
  assert.deepEqual(semLocal.map((_, i) => comecaMaisLonge(semLocal, i)), [false, false]);
});
