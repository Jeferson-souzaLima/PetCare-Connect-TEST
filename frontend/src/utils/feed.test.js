import assert from "node:assert/strict";
import test from "node:test";
import { chaveDoFeed, intercalar, juntarFeed, marcarVolta, montarBlocosDoFeed } from "./feed.js";

test("juntarFeed: produto e serviço com o mesmo id não se anulam; repetidos saem", () => {
  const atuais = [{ tipo: "produto", id: 1 }];
  const novos = [{ tipo: "servico", id: 1 }, { tipo: "produto", id: 1 }, { tipo: "produto", id: 2 }];
  assert.deepEqual(juntarFeed(atuais, novos).map(chaveDoFeed), ["produto-1", "servico-1", "produto-2"]);
  assert.deepEqual(juntarFeed(atuais, undefined), atuais);
});

test("intercalar: reveza as listas e completa com a que sobrar", () => {
  assert.deepEqual(intercalar(["s1"], ["p1", "p2", "p3"]), ["s1", "p1", "p2", "p3"]);
  assert.deepEqual(intercalar(["s1", "s2"], ["p1"]), ["s1", "p1", "s2"]);
  assert.deepEqual(intercalar([], []), []);
});

test("montarBlocosDoFeed: carrossel de produtos, serviços e uma loja nova por bloco", () => {
  const produto = (id, loja, extra = {}) => ({ tipo: "produto", id, loja_id: loja, loja: { id: loja, nome: `Loja ${loja}`, logo: "l.webp" }, perto: true, distancia: 1, loja_entrega_ativa: true, ...extra });
  const servico = (id, loja, extra = {}) => ({ tipo: "servico", id, loja_id: loja, loja_nome: `Loja ${loja}`, loja_imagem: null, perto: false, distancia: 30, loja_entrega_ativa: false, ...extra });
  const itens = [produto(1, 8), servico(2, 9), produto(3, 9), servico(4, 8), produto(5, 8, { perto: false, distancia: 40 })];

  const blocos = montarBlocosDoFeed(itens, 3);
  assert.equal(blocos.length, 2);
  assert.deepEqual(blocos[0].produtos.map((p) => p.id), [1, 3]);
  assert.deepEqual(blocos[0].servicos.map((s) => s.id), [2]);
  assert.equal(blocos[0].titulo, "Perto de você");
  assert.deepEqual(blocos[0].loja, { id: 8, nome_fantasia: "Loja 8", imagem: "l.webp", distancia: 1, entrega_ativa: true });
  // A loja 8 já apareceu: o segundo bloco mostra a 9 ou, se só tiver a 8, nenhuma.
  assert.equal(blocos[1].loja, null);
  assert.equal(blocos[1].titulo, "Mais para você", "longe do cliente: sem dizer que é longe");
  assert.equal(montarBlocosDoFeed([produto(1, 8, { perto: false, distancia: null })])[0].titulo, "Mais para você");
  assert.deepEqual(montarBlocosDoFeed([]), []);
});

test("nova volta do feed: os mesmos itens entram de novo, sem misturar voltas num bloco", () => {
  const item = (id) => ({ tipo: "produto", id, loja_id: 1, loja: { id: 1, nome: "Loja 1" } });
  const primeira = [item(1), item(2), item(3)];
  const segunda = marcarVolta([item(3), item(1), item(2)], 1);

  assert.deepEqual(marcarVolta(primeira, 0), primeira, "a primeira volta não muda");
  assert.equal(chaveDoFeed(segunda[0]), "produto-3-v1");
  const feed = juntarFeed(primeira, segunda);
  assert.equal(feed.length, 6);
  assert.equal(juntarFeed(feed, segunda).length, 6, "dentro da mesma volta continua sem repetir");

  const blocos = montarBlocosDoFeed(feed, 4);
  assert.deepEqual(blocos.map((b) => b.produtos.map((p) => p.id)), [[1, 2, 3], [3, 1, 2]]);
  assert.equal(new Set(blocos.map((b) => b.chave)).size, 2, "chaves de bloco diferentes");
});
