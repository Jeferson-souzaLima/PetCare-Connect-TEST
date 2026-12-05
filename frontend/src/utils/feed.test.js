import assert from "node:assert/strict";
import test from "node:test";
import { chaveDoFeed, comecaMaisLonge, juntarFeed, bannerDepoisDe } from "./feed.js";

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

test("bannerDepoisDe: um a cada 10 itens, revezando os patrocinados", () => {
  const patrocinados = [{ id: "a" }, { id: "b" }];
  assert.equal(bannerDepoisDe(8, patrocinados), null);
  assert.equal(bannerDepoisDe(9, patrocinados).id, "a");
  assert.equal(bannerDepoisDe(19, patrocinados).id, "b");
  assert.equal(bannerDepoisDe(29, patrocinados).id, "a");
  assert.equal(bannerDepoisDe(9, []), null);
});
