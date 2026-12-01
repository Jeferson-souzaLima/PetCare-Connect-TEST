import assert from "node:assert/strict";
import test from "node:test";
import { distanciasDeExemplo, localDoFrete, modoDoFrete, simularFrete, valoresDoModo } from "./frete.js";

test("localDoFrete: local do app primeiro; sem ele, o endereço da conta; sem nada, null", () => {
  const app = { origem: "gps", cidade: "Osasco", uf: "SP", latitude: -23.5, longitude: -46.7 };
  const conta = { latitude: "-23.6", longitude: "-46.8" };

  assert.deepEqual(localDoFrete(app, conta), { latitude: -23.5, longitude: -46.7, origem: "gps", rotulo: "Sua localização atual (Osasco - SP)" });
  assert.equal(localDoFrete({ ...app, origem: "busca" }, conta).rotulo, "Osasco - SP");
  assert.equal(localDoFrete({ ...app, origem: "busca" }, conta).origem, "busca");
  assert.equal(localDoFrete({ ...app, origem: "perfil" }, conta).rotulo, "Meu endereço (Osasco - SP)");
  assert.deepEqual(localDoFrete(null, conta), { latitude: -23.6, longitude: -46.8, origem: "conta", rotulo: "Endereço salvo na sua conta" });
  assert.equal(localDoFrete(null, { latitude: null, longitude: null }), null);
  assert.equal(localDoFrete(null, null), null);
});

test("modoDoFrete e valoresDoModo: os 3 modos usam os mesmos campos da loja", () => {
  assert.equal(modoDoFrete({ taxa_entrega_fixa: "0.00", taxa_entrega_por_km: "0.00" }), "gratis");
  assert.equal(modoDoFrete({ taxa_entrega_fixa: "8.00", taxa_entrega_por_km: "0.00" }), "fixo");
  assert.equal(modoDoFrete({ taxa_entrega_fixa: "5.00", taxa_entrega_por_km: "2.00" }), "distancia");

  const atuais = { taxa_entrega_fixa: 5, taxa_entrega_por_km: 2 };
  assert.deepEqual(valoresDoModo("gratis", atuais), { taxa_entrega_fixa: 0, taxa_entrega_por_km: 0 });
  assert.deepEqual(valoresDoModo("fixo", atuais), { taxa_entrega_fixa: 5, taxa_entrega_por_km: 0 });
  assert.deepEqual(valoresDoModo("distancia", atuais), atuais);
});

test("simularFrete: mesma conta da API (fixa + km × valor) e nada fora do raio", () => {
  const loja = { taxa_entrega_fixa: "5.00", taxa_entrega_por_km: "2.00", raio_entrega_km: "10.00" };
  assert.equal(simularFrete(loja, 3), 11);
  assert.equal(simularFrete(loja, 10), 25);
  assert.equal(simularFrete(loja, 11), null);
});

test("distanciasDeExemplo: até 3 distâncias dentro, o próprio raio e uma fora", () => {
  assert.deepEqual(distanciasDeExemplo(10), [1, 3, 5, 10, 11]);
  assert.deepEqual(distanciasDeExemplo(2), [1, 2, 3]);
  assert.deepEqual(distanciasDeExemplo(0), []);
});
