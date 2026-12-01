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
