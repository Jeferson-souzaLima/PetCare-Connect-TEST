/*
 * A API aceita só JPG ou PNG de verdade, até 5 MB. Fotos de celular, do
 * WhatsApp ou de geradores de imagem costumam vir em WEBP (às vezes com nome
 * .jpg), HEIC ou maiores que isso. Antes de enviar, o navegador converte o que
 * conseguir abrir para JPG e reduz o tamanho.
 *
 * Fotos de produto (opção otimizar) são reduzidas também quando pesam mais que
 * FOTO_LEVE_BYTES: a vitrine não precisa de mais que 1600 px, e o envio em lote
 * fica muito mais rápido.
 */

export const LIMITE_BYTES = 5 * 1024 * 1024;
export const FOTO_LEVE_BYTES = 300 * 1024;
const PADRAO = { ladoMaximo: 2000, qualidade: 0.88 };
const OTIMIZADA = { ladoMaximo: 1600, qualidade: 0.85 };

/** "jpeg" | "png" | null, pelo conteúdo real do arquivo (e não pelo nome). */
export function formatoPeloConteudo(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  const png = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length >= 8 && png.every((valor, i) => bytes[i] === valor)) return "png";
  return null;
}

/** Arquivo que a API aceita sem conversão. */
export function aceitoSemConverter(formato, tamanho) {
  return formato !== null && tamanho <= LIMITE_BYTES;
}

/** Se o arquivo precisa ser convertido (ou, com otimizar, reduzido) antes do envio. */
export function precisaConverter(formato, tamanho, otimizar = false) {
  if (!aceitoSemConverter(formato, tamanho)) return true;
  return otimizar && tamanho > FOTO_LEVE_BYTES;
}

/** Medidas que cabem no lado máximo, mantendo a proporção. */
export function medidasReduzidas(largura, altura, ladoMaximo = PADRAO.ladoMaximo) {
  const escala = Math.min(1, ladoMaximo / Math.max(largura, altura));
  return { largura: Math.round(largura * escala), altura: Math.round(altura * escala) };
}

async function abrirImagem(arquivo) {
  try {
    return await createImageBitmap(arquivo);
  } catch {
    throw new Error("Não foi possível abrir esta imagem. Use uma foto em JPG ou PNG.");
  }
}

/** O próprio arquivo, com o tipo certo mesmo quando o nome engana (ex.: PNG salvo como .jpg). */
function comTipoCerto(arquivo, formato) {
  const tipo = formato === "png" ? "image/png" : "image/jpeg";
  return arquivo.type === tipo ? arquivo : new File([arquivo], trocarExtensao(arquivo.name, formato === "png" ? "png" : "jpg"), { type: tipo });
}

/** Cópia em JPG (fundo branco), com o maior lado de no máximo ladoMaximo. */
async function converterParaJpg(arquivo, { ladoMaximo, qualidade }) {
  const imagem = await abrirImagem(arquivo);
  const { largura, altura } = medidasReduzidas(imagem.width, imagem.height, ladoMaximo);
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const contexto = canvas.getContext("2d");
  contexto.fillStyle = "#ffffff";
  contexto.fillRect(0, 0, largura, altura);
  contexto.drawImage(imagem, 0, 0, largura, altura);
  imagem.close?.();

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", qualidade));
  if (!blob || blob.size > LIMITE_BYTES) {
    throw new Error("Não foi possível preparar esta imagem. Tente outra foto.");
  }
  return new File([blob], trocarExtensao(arquivo.name, "jpg"), { type: "image/jpeg" });
}

/**
 * Devolve um arquivo pronto para envio: o próprio, se já for JPG/PNG de até 5 MB
 * (com otimizar, também leve); senão, uma cópia em JPG reduzida. Se a cópia não
 * ficar menor que um original aceito, vai o original.
 */
export async function prepararImagem(arquivo, { otimizar = false } = {}) {
  const cabecalho = new Uint8Array(await arquivo.slice(0, 8).arrayBuffer());
  const formato = formatoPeloConteudo(cabecalho);

  if (!precisaConverter(formato, arquivo.size, otimizar)) return comTipoCerto(arquivo, formato);

  const copia = await converterParaJpg(arquivo, otimizar ? OTIMIZADA : PADRAO);
  if (aceitoSemConverter(formato, arquivo.size) && copia.size >= arquivo.size) return comTipoCerto(arquivo, formato);
  return copia;
}

/** Prepara várias imagens (ex.: fotos de um produto). */
export function prepararImagens(arquivos, opcoes) {
  return Promise.all(Array.from(arquivos).map((arquivo) => prepararImagem(arquivo, opcoes)));
}

export function trocarExtensao(nome, extensao) {
  const base = String(nome || "imagem").replace(/\.[^./\\]+$/, "") || "imagem";
  return `${base}.${extensao}`;
}
