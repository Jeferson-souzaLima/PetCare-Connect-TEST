/*
 * Envio de fotos em lote: o nome de cada arquivo (sem a extensão) é o SKU ou o código de
 * barras do produto. Fotos extras do mesmo produto: "RAC-001 (2).jpg", "RAC-001 (3).jpg"
 * (o nome que o Windows dá às cópias; espaço e parênteses não existem no SKU).
 * Maiúsculas e minúsculas não importam, como no banco.
 */

export const LIMITE_ARQUIVOS = 500;
export const FOTOS_POR_PRODUTO = 10;
export const LIMITE_ARQUIVO_MB = 25;

const EXTENSAO_IMAGEM = /\.(jpe?g|png|webp|heic|heif|avif)$/i;

/** Chave de busca (SKU ou código de barras, em minúsculas) e a ordem da foto. */
export function lerNomeDaFoto(nomeDoArquivo) {
  const base = String(nomeDoArquivo ?? "").replace(/\.[^.]+$/, "").trim();
  const copia = base.match(/^(.*\S)\s*\((\d{1,3})\)$/);
  if (copia) return { chave: copia[1].toLowerCase(), ordem: Number(copia[2]) };
  return { chave: base.toLowerCase(), ordem: 1 };
}

function indexar(produtos, campo) {
  const indice = new Map();
  for (const produto of produtos) {
    const valor = String(produto[campo] ?? "").trim().toLowerCase();
    if (valor) indice.set(valor, produto);
  }
  return indice;
}

/** Produto do arquivo, ou a mensagem do motivo de ficar de fora. */
function produtoDoArquivo(arquivo, porSku, porCodigo) {
  if (!EXTENSAO_IMAGEM.test(arquivo.name)) return { mensagem: "Não é uma imagem. Use fotos em JPG ou PNG." };
  if (arquivo.size > LIMITE_ARQUIVO_MB * 1024 * 1024) return { mensagem: `Arquivo maior que ${LIMITE_ARQUIVO_MB} MB.` };

  const { chave, ordem } = lerNomeDaFoto(arquivo.name);
  const peloSku = porSku.get(chave);
  const peloCodigo = porCodigo.get(chave);
  if (peloSku && peloCodigo && peloSku.id !== peloCodigo.id) {
    return { mensagem: "O nome bate com o SKU de um produto e o código de barras de outro. Renomeie a foto." };
  }
  const produto = peloSku ?? peloCodigo;
  if (!produto) return { mensagem: "Nenhum produto com esse SKU ou código de barras." };
  return { produto, ordem };
}

const quantasFotos = (n) => `${n} foto${n === 1 ? "" : "s"}`;

/**
 * Confere as fotos escolhidas contra os produtos da loja, sem enviar nada.
 * prontos: [{ produto, arquivos }] (a foto sem número vem primeiro e vira a principal de
 * quem não tem foto); problemas e avisos: [{ titulo, mensagem }].
 * Por padrão, produto que já tem foto fica de fora (enviar a mesma pasta de novo não duplica).
 */
export function conferirFotos(arquivos, produtos, { incluirComFoto = false } = {}) {
  const porSku = indexar(produtos, "sku");
  const porCodigo = indexar(produtos, "codigo_barras");
  const problemas = [];
  const avisos = [];
  const grupos = new Map();

  for (const arquivo of arquivos) {
    const { produto, ordem, mensagem } = produtoDoArquivo(arquivo, porSku, porCodigo);
    if (mensagem) {
      problemas.push({ titulo: arquivo.name, mensagem });
      continue;
    }
    if (!grupos.has(produto.id)) grupos.set(produto.id, { produto, fotos: [] });
    grupos.get(produto.id).fotos.push({ arquivo, ordem });
  }

  const prontos = [];
  for (const { produto, fotos } of grupos.values()) {
    const existentes = produto.imagens?.length ?? 0;
    if (existentes > 0 && !incluirComFoto) {
      problemas.push({ titulo: produto.nome, mensagem: `Já tem ${quantasFotos(existentes)}. Para adicionar estas, marque a opção acima.` });
      continue;
    }
    const vagas = FOTOS_POR_PRODUTO - existentes;
    if (vagas <= 0) {
      problemas.push({ titulo: produto.nome, mensagem: `Já tem ${FOTOS_POR_PRODUTO} fotos, o máximo por produto.` });
      continue;
    }

    const ordenadas = fotos
      .sort((a, b) => a.ordem - b.ordem || a.arquivo.name.localeCompare(b.arquivo.name))
      .map((foto) => foto.arquivo);
    const enviadas = ordenadas.slice(0, vagas);
    if (ordenadas.length > vagas) {
      const sobras = ordenadas.slice(vagas).map((arquivo) => arquivo.name).join(", ");
      avisos.push({ titulo: produto.nome, mensagem: `Cabem só mais ${quantasFotos(vagas)} (máximo de ${FOTOS_POR_PRODUTO}). Ficam de fora: ${sobras}.` });
    }
    prontos.push({ produto, arquivos: enviadas });
  }

  return { prontos, problemas, avisos };
}

/** Produtos que receberam foto e ainda estão inativos (para o botão de ativar). */
export function inativosComFoto(enviados) {
  return enviados.filter((produto) => !Number(produto.ativo));
}

/** Mensagem do erro de um produto: a da API, a do preparo da foto ou a de conexão. */
export function mensagemDoEnvio(erro, padrao) {
  if (erro?.response?.data?.mensagem) return erro.response.data.mensagem;
  if (erro?.isAxiosError) return erro.response ? padrao : "Sem conexão com o servidor. Tente de novo.";
  return erro?.message || padrao;
}

/**
 * Executa a tarefa em cada item, no máximo `concorrencia` ao mesmo tempo. Uma falha não
 * para as outras: devolve { feitos: [item], falhas: [{ item, erro }] }.
 */
export async function processarEmFila(itens, tarefa, { concorrencia = 3, aoAvancar } = {}) {
  const feitos = [];
  const falhas = [];
  let proximo = 0;
  const trabalhar = async () => {
    while (proximo < itens.length) {
      const item = itens[proximo];
      proximo += 1;
      try {
        await tarefa(item);
        feitos.push(item);
      } catch (erro) {
        falhas.push({ item, erro });
      }
      aoAvancar?.();
    }
  };
  await Promise.all(Array.from({ length: Math.min(concorrencia, itens.length) }, trabalhar));
  return { feitos, falhas };
}
