import test from "node:test";
import assert from "node:assert/strict";
import { dataLocalISO } from "./formatadores.js";

test("dataLocalISO: usa o dia do aparelho, não o de UTC (à noite o toISOString já daria amanhã)", () => {
  // 30/11 às 23:30 no horário local: o dia continua sendo 30.
  assert.equal(dataLocalISO(new Date(2026, 10, 30, 23, 30)), "2026-11-30");
  assert.equal(dataLocalISO(new Date(2026, 0, 5, 0, 0)), "2026-01-05");
});
