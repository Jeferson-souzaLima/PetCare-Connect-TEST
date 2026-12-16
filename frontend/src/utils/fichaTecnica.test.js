import assert from "node:assert/strict";
import test from "node:test";
import {
  camposDoProduto,
  fichaDoProdutoNoForm,
  FICHA_VAZIA_PRODUTO,
  formatarConteudo,
  linhasDaFicha,
  linhasDoProduto,
  temEspecies,
} from "./fichaTecnica.js";

const ESPECIES = { id: "especies", rotulo: "Indicado para", tipo: "multipla", opcoes: ["Cachorro", "Gato"] };
const CONFIG = {
  unidades: [{ id: "kg", rotulo: "kg" }, { id: "un", rotulo: "unidade(s)" }],
  especies: ESPECIES,
  porCategoria: {
    racoes: [
      { id: "sabor", rotulo: "Sabor", tipo: "texto" },
      { id: "niveis_garantia", rotulo: "Níveis de garantia (g/kg)", tipo: "niveis", itens: [{ id: "umidade", rotulo: "Umidade (máx.)" }, { id: "proteina_bruta", rotulo: "Proteína bruta (mín.)" }] },
      { id: "modo_de_usar", rotulo: "Modo de usar", tipo: "texto_longo" },
      { id: "exige_receita", rotulo: "Venda sob prescrição", tipo: "sim_nao" },
    ],
  },
};

test("campos do produto: espécies e os da categoria (categoria sem lista: só espécies)", () => {
  assert.deepEqual(camposDoProduto(CONFIG, "racoes").map((c) => c.id), ["especies", "sabor", "niveis_garantia", "modo_de_usar", "exige_receita"]);
  assert.deepEqual(camposDoProduto(CONFIG, "outra"), [ESPECIES]);
  assert.deepEqual(camposDoProduto(null, "racoes"), []);
});

test("linhas da ficha: só o preenchido, na ordem dos campos", () => {
  const campos = camposDoProduto(CONFIG, "racoes");
  assert.deepEqual(linhasDaFicha(campos, null), []);
  assert.deepEqual(
    linhasDaFicha(campos, {
      modo_de_usar: "Servir 2x ao dia",
      especies: ["Cachorro", "Gato"],
      sabor: "",
      niveis_garantia: { proteina_bruta: 260.5 },
      exige_receita: false,
      antigo: "de outra categoria",
    }),
    [
      { id: "especies", rotulo: "Indicado para", valor: "Cachorro, Gato" },
      { id: "niveis_garantia", rotulo: "Níveis de garantia (g/kg)", tipo: "niveis", itens: [{ rotulo: "Proteína bruta (mín.)", valor: "260,5" }] },
      { id: "modo_de_usar", rotulo: "Modo de usar", valor: "Servir 2x ao dia", tipo: "texto_longo" },
      { id: "exige_receita", rotulo: "Venda sob prescrição", valor: "Não" },
    ]
  );
  assert.deepEqual(linhasDaFicha(campos, { niveis_garantia: {} }), [], "níveis vazios não aparecem");
});

test("ficha do produto: marca e conteúdo, campos da categoria e a embalagem por último", () => {
  assert.equal(formatarConteudo("15.00", "kg", CONFIG.unidades), "15 kg");
  assert.equal(formatarConteudo("1", "un", CONFIG.unidades), "1 unidade(s)");
  assert.equal(formatarConteudo(null, "kg", CONFIG.unidades), null);

  const completo = {
    marca: "Golden", conteudo_valor: "10.10", conteudo_unidade: "kg", peso_kg: "0.350",
    altura_cm: "30.0", largura_cm: "20.5", comprimento_cm: "10.0", codigo_barras: "4006381333931",
    categoria: { slug: "racoes" }, ficha: { especies: ["Gato"], sabor: "Peixe" },
  };
  assert.deepEqual(linhasDoProduto(completo, CONFIG), [
    { id: "marca", rotulo: "Marca", valor: "Golden" },
    { id: "conteudo", rotulo: "Conteúdo", valor: "10,1 kg" },
    { id: "especies", rotulo: "Indicado para", valor: "Gato" },
    { id: "sabor", rotulo: "Sabor", valor: "Peixe" },
    { id: "peso_kg", rotulo: "Peso da embalagem", valor: "0,35 kg" },
    { id: "medidas", rotulo: "Embalagem (A x L x C)", valor: "30 x 20,5 x 10 cm" },
    { id: "codigo_barras", rotulo: "Código de barras", valor: "4006381333931" },
  ]);
  assert.deepEqual(linhasDoProduto({ marca: null, altura_cm: "12", ficha: null }, null), [
    { id: "altura_cm", rotulo: "Altura da embalagem", valor: "12 cm" },
  ]);
});

test("formulário: produto do banco vira campos editáveis; novo começa vazio", () => {
  assert.deepEqual(fichaDoProdutoNoForm({ marca: "Golden", conteudo_valor: "15.00", conteudo_unidade: "kg", codigo_barras: null, peso_kg: "0.350", ficha: { especies: ["Gato"] } }), {
    sku: "", marca: "Golden", conteudo_valor: "15", conteudo_unidade: "kg", codigo_barras: "", peso_kg: "0.35",
    altura_cm: "", largura_cm: "", comprimento_cm: "", ficha: { especies: ["Gato"] },
  });
  assert.deepEqual(fichaDoProdutoNoForm({}).ficha, {}, "produto antigo sem ficha");
  assert.equal(FICHA_VAZIA_PRODUTO.marca, "");
  assert.equal(temEspecies({ especies: ["Gato"] }), true);
  assert.equal(temEspecies({ especies: [] }), false);
  assert.equal(temEspecies(null), false);
});
