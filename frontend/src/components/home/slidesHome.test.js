import test from "node:test";
import assert from "node:assert/strict";
import { SLIDE_RESERVA, SLIDES_HOME } from "./slidesHome.js";

// Rotas que existem no router (o destino do banner precisa abrir uma página de verdade).
const ROTAS = ["/produtos", "/servicos", "/lojas", "/register-lojista"];

test("slides de imagem: arquivos celular/desktop e alt; só visuais (sem destino)", () => {
  const imagens = SLIDES_HOME;
  assert.ok(imagens.length >= 4);
  for (const slide of imagens) {
    assert.match(slide.arquivo.mobile, /-mobile\.webp$/, slide.id);
    assert.match(slide.arquivo.desktop, /-desktop\.webp$/, slide.id);
    assert.ok(slide.alt.length > 20, `${slide.id}: alt descreve o banner`);
    assert.equal(slide.destino, undefined, `${slide.id}: banner de imagem não é clicável`);
  }
});

test("o carrossel só tem banners de imagem; o slide em texto fica de reserva", () => {
  assert.ok(SLIDES_HOME.every((s) => s.tipo === "imagem"));
  assert.equal(new Set(SLIDES_HOME.map((s) => s.id)).size, SLIDES_HOME.length);
  assert.equal(SLIDE_RESERVA.tipo, "html");
  assert.equal(SLIDE_RESERVA.imagem, undefined, "a reserva não usa foto");
  assert.ok(SLIDE_RESERVA.acoes.every((a) => ROTAS.includes(a.destino)));
});
