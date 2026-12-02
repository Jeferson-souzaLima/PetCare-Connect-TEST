import test from "node:test";
import assert from "node:assert/strict";
import { dataLocalISO, formatarData, formatarMoeda, textoSemMarkdown } from "./formatadores.js";

test("textoSemMarkdown: tira negrito, títulos, listas e links; mantém o texto", () => {
  assert.equal(textoSemMarkdown("**Petliders Premium** para cães"), "Petliders Premium para cães");
  assert.equal(textoSemMarkdown("# Título\n- item _um_\n* item 2"), "Título\nitem um\nitem 2");
  assert.equal(textoSemMarkdown("Veja [o site](https://x.com) e `código`"), "Veja o site e código");
  assert.equal(textoSemMarkdown("Ração 2*3 kg"), "Ração 2*3 kg");
  assert.equal(textoSemMarkdown(null), "");
});

test("formatarMoeda: vírgula decimal (R$ 12,90), nunca ponto", () => {
  assert.equal(formatarMoeda("12.90").replace(/\s/g, " "), "R$ 12,90");
});

test("dataLocalISO: usa o dia do aparelho, não o de UTC (à noite o toISOString já daria amanhã)", () => {
  // 30/11 às 23:30 no horário local: o dia continua sendo 30.
  assert.equal(dataLocalISO(new Date(2026, 10, 30, 23, 30)), "2026-11-30");
  assert.equal(dataLocalISO(new Date(2026, 0, 5, 0, 0)), "2026-01-05");
});

test("formatarData: só a data em pt-BR; valor inválido não quebra a tela", () => {
  assert.equal(formatarData(new Date(2026, 10, 28, 21, 40)), "28/11/2026");
  assert.equal(formatarData(null), "data não disponível");
  assert.equal(formatarData("abc"), "data não disponível");
});
