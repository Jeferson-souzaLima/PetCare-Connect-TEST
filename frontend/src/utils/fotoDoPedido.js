/**
 * Foto do cartão do pedido: a do produto quando o pedido tem um só produto;
 * com mais de um produto (ou sem foto), null, e o cartão mostra a sacola.
 */
export function fotoDoPedido(pedido) {
  return pedido?.itens?.length === 1 ? pedido.itens[0].imagem || null : null;
}
