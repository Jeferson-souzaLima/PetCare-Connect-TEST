// Promoção do produto na vitrine (sem React), testada em precoProduto.test.js.
// A API manda "preco" (o que o cliente paga hoje) e "preco_original" só enquanto a promoção vale.

/** true quando a promoção está valendo: há preço original maior que o preço de hoje. */
export function emPromocao(produto) {
  const original = Number(produto?.preco_original);
  return Number.isFinite(original) && original > Number(produto?.preco);
}

/** Desconto em % arredondado (ex.: 20 para "-20%"), ou null sem promoção. */
export function descontoPercentual(produto) {
  if (!emPromocao(produto)) return null;
  const desconto = Math.round((1 - Number(produto.preco) / Number(produto.preco_original)) * 100);
  return desconto > 0 ? desconto : null;
}
