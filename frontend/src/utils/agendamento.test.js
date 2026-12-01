import test from "node:test";
import assert from "node:assert/strict";
import { enderecoEmTexto } from "./endereco.js";
import { aguardandoConclusao, statusAgendamento } from "./statusAgendamento.js";

test("enderecoEmTexto: endereço completo em uma linha; incompleto fica vazio", () => {
  const endereco = { cep: "06700000", logradouro: "Rua A", numero: "10", complemento: "apto 2", bairro: "Centro", cidade: "Cotia", uf: "SP" };
  assert.equal(enderecoEmTexto(endereco), "Rua A, 10 - apto 2 - Centro, Cotia/SP, CEP 06700000");
  assert.equal(enderecoEmTexto({ ...endereco, complemento: "" }), "Rua A, 10 - Centro, Cotia/SP, CEP 06700000");
  assert.equal(enderecoEmTexto({ ...endereco, numero: "" }), "");
});

test("statusAgendamento: rótulos em português e reserva para status desconhecido", () => {
  assert.equal(statusAgendamento("cancelado_loja").rotulo, "Cancelado pela loja");
  assert.equal(statusAgendamento("aguardando_pagamento").rotulo, "Aguardando pagamento");
  assert.equal(statusAgendamento("novo_status").rotulo, "novo status");
});

test("aguardandoConclusao: só confirmado com o horário já passado", () => {
  const agora = new Date(2026, 10, 30, 12, 0);
  assert.equal(aguardandoConclusao({ status: "confirmado", data_inicio: new Date(2026, 10, 30, 9, 30) }, agora), true);
  assert.equal(aguardandoConclusao({ status: "confirmado", data_inicio: new Date(2026, 10, 30, 15, 0) }, agora), false);
  assert.equal(aguardandoConclusao({ status: "concluido", data_inicio: new Date(2026, 10, 30, 9, 30) }, agora), false);
});
