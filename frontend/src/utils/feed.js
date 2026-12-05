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

/** Antes deste item entra o separador "Mais longe de você" (primeiro item fora do raio depois de itens perto). */
export function comecaMaisLonge(itens, indice) {
  return indice > 0 && itens[indice - 1].perto && !itens[indice].perto;
}

/** De quantos em quantos itens do feed entra um banner patrocinado. */
export const ITENS_ENTRE_BANNERS = 10;

/**
 * Banner patrocinado que entra depois do item "indice" (a cada ITENS_ENTRE_BANNERS itens),
 * revezando os impulsionados; null quando não é a vez ou não há nenhum.
 */
export function bannerDepoisDe(indice, impulsionados) {
  if (!impulsionados?.length || (indice + 1) % ITENS_ENTRE_BANNERS !== 0) return null;
  const vez = (indice + 1) / ITENS_ENTRE_BANNERS - 1;
  return impulsionados[vez % impulsionados.length];
}
