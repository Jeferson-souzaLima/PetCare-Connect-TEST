import assert from "node:assert/strict";
import test from "node:test";
import { pendenciaDoFrete, pendenciasAgendamento, pendenciasCarrinho, primeiraPendente } from "./etapasCompra.js";

const FRETE_OK = { pronto: true, estado: "ok", frete: 10 };
const CONTATO = { nome: "Ana", telefone: "11999999999" };

test("pendenciaDoFrete: só fica livre com o valor calculado", () => {
  assert.equal(pendenciaDoFrete(FRETE_OK), "");
  assert.match(pendenciaDoFrete({ pronto: false, estado: "calculando" }), /Aguarde/);
  assert.match(pendenciaDoFrete({ pronto: false, estado: "sem_endereco" }), /endereço/);
  assert.equal(pendenciaDoFrete({ pronto: false, estado: "erro", mensagem: "Fora da área." }), "Fora da área.");
  assert.match(pendenciaDoFrete({ pronto: false, estado: "erro", mensagem: "" }), /Não foi possível/);
});

test("pendenciasCarrinho: uma mensagem por etapa; a revisão nunca trava sozinha", () => {
  const completo = { itens: [{ id: 1 }], modalidade: "retirada", frete: { pronto: false }, contato: CONTATO };
  assert.deepEqual(pendenciasCarrinho(completo), ["", "", "", ""]);

  const pendencias = pendenciasCarrinho({ itens: [], modalidade: "entrega", frete: { pronto: false, estado: "sem_endereco" }, contato: { nome: " ", telefone: "" } });
  assert.match(pendencias[0], /vazio/);
  assert.match(pendencias[1], /endereço/);
  assert.match(pendencias[2], /nome/);
  assert.equal(pendencias[3], "");

  assert.match(pendenciasCarrinho({ ...completo, contato: { nome: "Ana", telefone: "  " } })[2], /telefone/);
  assert.equal(pendenciasCarrinho({ ...completo, modalidade: "entrega", frete: FRETE_OK })[1], "");
});

test("pendenciasAgendamento: pet, data e horário, transporte com valor calculado", () => {
  const completo = { pet: 3, data: "2026-12-20", hora: "10:00", transporte: "sem", frete: { pronto: false } };
  assert.deepEqual(pendenciasAgendamento(completo), ["", "", "", ""]);
  assert.match(pendenciasAgendamento({ ...completo, pet: "" })[0], /pet/);
  assert.match(pendenciasAgendamento({ ...completo, data: "" })[1], /data/);
  assert.match(pendenciasAgendamento({ ...completo, hora: "" })[1], /horário/);
  assert.match(pendenciasAgendamento({ ...completo, transporte: "" })[2], /Escolha/);
  assert.match(pendenciasAgendamento({ ...completo, transporte: "com", frete: { pronto: false, estado: "calculando" } })[2], /Aguarde/);
});

test("primeiraPendente: olha só as etapas antes de `ate`", () => {
  assert.equal(primeiraPendente(["", "falta", "", ""]), 1);
  assert.equal(primeiraPendente(["", "falta", "", ""], 1), -1);
  assert.equal(primeiraPendente(["", "", "", ""]), -1);
});
