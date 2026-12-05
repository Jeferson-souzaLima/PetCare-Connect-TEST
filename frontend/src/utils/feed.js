// Regras puras do feed da home (sem React), testadas em feed.test.js.

/** Produto e serviço podem ter o mesmo id: a chave inclui o tipo. */
export function chaveDoFeed(item) {
  return `${item.tipo}-${item.id}`;
}

/** Soma uma página ao feed sem repetir itens já mostrados. */
export function juntarFeed(atuais, novos) {
  const vistos = new Set(atuais.map(chaveDoFeed));
  return [...atuais, ...(novos ?? []).filter((item) => !vistos.has(chaveDoFeed(item)))];
}

/** Quantos itens do rodízio formam um bloco do feed (carrossel + serviços + loja). */
export const ITENS_POR_BLOCO = 10;

/** Título do carrossel de produtos do bloco, conforme a distância dos itens. */
function tituloDoBloco(itens) {
  if (itens.some((item) => item.perto)) return "Perto de você";
  if (itens.some((item) => item.distancia !== null && item.distancia !== undefined)) return "Mais longe de você";
  return "Mais para você";
}

/** A loja do item no formato do card de loja (LojaCard). */
function lojaDoItem(item) {
  const produto = item.tipo === "produto";
  return {
    id: item.loja_id,
    nome_fantasia: produto ? item.loja?.nome : item.loja_nome,
    imagem: produto ? item.loja?.logo : item.loja_imagem,
    distancia: item.distancia ?? undefined,
    entrega_ativa: item.loja_entrega_ativa,
  };
}

/**
 * Feed em blocos (como no mockup), na ordem do rodízio: a cada ITENS_POR_BLOCO itens,
 * um carrossel com os produtos, a lista dos serviços e o card de uma loja do trecho
 * que ainda não apareceu. banner: índice do bloco (para revezar os patrocinados).
 */
export function montarBlocosDoFeed(itens, tamanho = ITENS_POR_BLOCO) {
  const blocos = [];
  const lojasMostradas = new Set();
  for (let inicio = 0; inicio < (itens?.length ?? 0); inicio += tamanho) {
    const trecho = itens.slice(inicio, inicio + tamanho);
    const comLoja = trecho.find((item) => item.loja_id && !lojasMostradas.has(item.loja_id));
    if (comLoja) lojasMostradas.add(comLoja.loja_id);
    blocos.push({
      chave: chaveDoFeed(trecho[0]),
      indice: blocos.length,
      titulo: tituloDoBloco(trecho),
      produtos: trecho.filter((item) => item.tipo === "produto"),
      servicos: trecho.filter((item) => item.tipo === "servico"),
      loja: comLoja ? lojaDoItem(comLoja) : null,
    });
  }
  return blocos;
}
