import assert from "node:assert/strict";
import test from "node:test";
import { agruparPorPeriodo, diasParaEscolher, periodoAberto, periodoDoHorario } from "./agendaHorarios.js";

test("diasParaEscolher: hoje, amanhã e depois o dia da semana, virando o mês e o ano", () => {
  const dias = diasParaEscolher("2026-12-30", 4);
  assert.deepEqual(dias, [
    { iso: "2026-12-30", semana: "Hoje", dia: 30, mes: "dez" },
    { iso: "2026-12-31", semana: "Amanhã", dia: 31, mes: "dez" },
    { iso: "2027-01-01", semana: "Sex", dia: 1, mes: "jan" },
    { iso: "2027-01-02", semana: "Sáb", dia: 2, mes: "jan" },
  ]);
  assert.equal(diasParaEscolher("2026-12-10").length, 30);
});

test("periodoDoHorario: madrugada até 05:59, manhã até 11:59, tarde até 17:59, noite até 23:59", () => {
  assert.equal(periodoDoHorario("00:00"), "madrugada");
  assert.equal(periodoDoHorario("05:59"), "madrugada");
  assert.equal(periodoDoHorario("06:00"), "manha");
  assert.equal(periodoDoHorario("12:00"), "tarde");
  assert.equal(periodoDoHorario("17:55"), "tarde");
  assert.equal(periodoDoHorario("18:00"), "noite");
  assert.equal(periodoDoHorario("23:55"), "noite");
});

test("agruparPorPeriodo: só os períodos com horário, na ordem do dia", () => {
  const grupos = agruparPorPeriodo(["09:00", "09:30", "14:00", "19:00"]);
  assert.deepEqual(grupos.map((g) => [g.id, g.horarios]), [["manha", ["09:00", "09:30"]], ["tarde", ["14:00"]], ["noite", ["19:00"]]]);
  assert.deepEqual(agruparPorPeriodo([]), []);

  // Serviço de 5 em 5 minutos, 24 horas: 288 horários em 4 períodos de 72.
  const diaTodo = Array.from({ length: 288 }, (_, i) => `${String(Math.floor(i / 12)).padStart(2, "0")}:${String((i % 12) * 5).padStart(2, "0")}`);
  assert.deepEqual(agruparPorPeriodo(diaTodo).map((g) => g.horarios.length), [72, 72, 72, 72]);
});

test("periodoAberto: o escolhido, senão o do horário marcado, senão o primeiro", () => {
  const grupos = agruparPorPeriodo(["09:00", "14:00", "19:00"]);
  assert.equal(periodoAberto(grupos, "noite", "09:00"), "noite");
  assert.equal(periodoAberto(grupos, "madrugada", "14:00"), "tarde", "período escolhido sem horário neste dia");
  assert.equal(periodoAberto(grupos, null, ""), "manha");
  assert.equal(periodoAberto([], "manha", ""), null);
});
