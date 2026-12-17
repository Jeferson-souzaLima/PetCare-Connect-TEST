import assert from "node:assert/strict";
import test from "node:test";
import { conferirFotos, FOTOS_POR_PRODUTO, inativosComFoto, lerNomeDaFoto, mensagemDoEnvio, processarEmFila } from "./fotosEmLote.js";

const foto = (name, size = 1000) => ({ name, size });
const produto = (id, extra = {}) => ({ id, nome: `Produto ${id}`, sku: null, codigo_barras: null, imagens: [], ativo: 0, ...extra });

test("lerNomeDaFoto: SKU ou código de barras, com a ordem das cópias", () => {
  assert.deepEqual(lerNomeDaFoto("RAC-001.jpg"), { chave: "rac-001", ordem: 1 });
  assert.deepEqual(lerNomeDaFoto("RAC-001 (2).JPG"), { chave: "rac-001", ordem: 2 });
  assert.deepEqual(lerNomeDaFoto("RAC-001(3).png"), { chave: "rac-001", ordem: 3 });
  assert.deepEqual(lerNomeDaFoto("RAC.001.jpeg"), { chave: "rac.001", ordem: 1 });
  assert.deepEqual(lerNomeDaFoto("7891000100103.png"), { chave: "7891000100103", ordem: 1 });
});

test("conferirFotos: liga pelo SKU (sem diferenciar maiúsculas) ou pelo código de barras e ordena", () => {
  const produtos = [produto(1, { sku: "RAC-001" }), produto(2, { codigo_barras: "7891000100103" })];
  const { prontos, problemas, avisos } = conferirFotos(
    [foto("rac-001 (2).jpg"), foto("RAC-001.jpg"), foto("7891000100103.png")],
    produtos,
  );
  assert.deepEqual(problemas, []);
  assert.deepEqual(avisos, []);
  assert.equal(prontos.length, 2);
  assert.deepEqual(prontos[0].arquivos.map((a) => a.name), ["RAC-001.jpg", "rac-001 (2).jpg"]);
  assert.equal(prontos[1].produto.id, 2);
});

test("conferirFotos: arquivo sem produto, que não é imagem, grande demais ou ambíguo fica de fora", () => {
  const produtos = [produto(1, { sku: "123" }), produto(2, { codigo_barras: "123" }), produto(3, { sku: "ABC" })];
  const { prontos, problemas } = conferirFotos(
    [foto("XYZ.jpg"), foto("ABC.pdf"), foto("ABC.jpg", 30 * 1024 * 1024), foto("123.jpg")],
    produtos,
  );
  assert.equal(prontos.length, 0);
  assert.deepEqual(problemas.map((p) => p.titulo), ["XYZ.jpg", "ABC.pdf", "ABC.jpg", "123.jpg"]);
  assert.match(problemas[0].mensagem, /Nenhum produto/);
  assert.match(problemas[1].mensagem, /Não é uma imagem/);
  assert.match(problemas[2].mensagem, /maior que/);
  assert.match(problemas[3].mensagem, /SKU de um produto e o código de barras de outro/);
});

test("conferirFotos: SKU e código de barras do mesmo produto não são ambíguos", () => {
  const { prontos, problemas } = conferirFotos([foto("123.jpg")], [produto(1, { sku: "123", codigo_barras: "123" })]);
  assert.equal(prontos.length, 1);
  assert.deepEqual(problemas, []);
});

test("conferirFotos: produto com foto fica de fora, a não ser que o lojista inclua", () => {
  const produtos = [produto(1, { sku: "A", imagens: [{ id: 9 }] })];
  const semIncluir = conferirFotos([foto("A.jpg")], produtos);
  assert.equal(semIncluir.prontos.length, 0);
  assert.match(semIncluir.problemas[0].mensagem, /Já tem 1 foto/);

  const incluindo = conferirFotos([foto("A.jpg")], produtos, { incluirComFoto: true });
  assert.equal(incluindo.prontos.length, 1);
});

test("conferirFotos: respeita o máximo de fotos por produto", () => {
  const cheio = produto(1, { sku: "A", imagens: Array.from({ length: FOTOS_POR_PRODUTO }, (_, i) => ({ id: i })) });
  const quase = produto(2, { sku: "B", imagens: Array.from({ length: FOTOS_POR_PRODUTO - 1 }, (_, i) => ({ id: i })) });
  const { prontos, problemas, avisos } = conferirFotos([foto("A.jpg"), foto("B.jpg"), foto("B (2).jpg")], [cheio, quase], { incluirComFoto: true });
  assert.match(problemas[0].mensagem, /o máximo por produto/);
  assert.deepEqual(prontos[0].arquivos.map((a) => a.name), ["B.jpg"]);
  assert.match(avisos[0].mensagem, /Ficam de fora: B \(2\)\.jpg/);
});

test("inativosComFoto e mensagemDoEnvio", () => {
  assert.deepEqual(inativosComFoto([{ id: 1, ativo: 0 }, { id: 2, ativo: 1 }]).map((p) => p.id), [1]);
  assert.equal(mensagemDoEnvio({ response: { data: { mensagem: "Produto não encontrado." } } }, "x"), "Produto não encontrado.");
  assert.equal(mensagemDoEnvio({ isAxiosError: true }, "x"), "Sem conexão com o servidor. Tente de novo.");
  assert.equal(mensagemDoEnvio({ isAxiosError: true, response: { status: 500 } }, "padrão"), "padrão");
  assert.equal(mensagemDoEnvio(new Error("Não foi possível abrir esta imagem."), "x"), "Não foi possível abrir esta imagem.");
});

test("processarEmFila: limita a concorrência e continua depois de uma falha", async () => {
  let rodando = 0;
  let maximo = 0;
  let avancos = 0;
  const { feitos, falhas } = await processarEmFila(
    [1, 2, 3, 4, 5],
    async (n) => {
      rodando += 1;
      maximo = Math.max(maximo, rodando);
      await new Promise((resolve) => setTimeout(resolve, 5));
      rodando -= 1;
      if (n === 2) throw new Error("falhou");
    },
    { concorrencia: 2, aoAvancar: () => { avancos += 1; } },
  );
  assert.equal(maximo, 2);
  assert.equal(avancos, 5);
  assert.deepEqual(feitos.sort(), [1, 3, 4, 5]);
  assert.deepEqual(falhas.map((f) => [f.item, f.erro.message]), [[2, "falhou"]]);
});
