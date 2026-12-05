import { formatarDataISO, formatarMoeda } from "@/utils/formatadores";
import { descontoPercentual } from "@/utils/precoProduto";

/**
 * Preço do produto na lista do lojista: com a promoção valendo, "por R$ Y de R$ X (-N%)" e até quando;
 * promoção cadastrada que já acabou aparece como encerrada (o cliente paga o preço normal).
 */
export function PrecoCatalogo({ item }) {
  const temPromocao = item.preco_promocional !== null && item.preco_promocional !== undefined;
  if (temPromocao && item.promocao_vigente) {
    const desconto = descontoPercentual({ preco: item.preco_promocional, preco_original: item.preco });
    return (
      <>
        <p className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="font-bold text-pc-verde-700">{formatarMoeda(item.preco_promocional)}</span>
          <s className="text-xs text-pc-texto-suave">{formatarMoeda(item.preco)}</s>
          {desconto && <span className="text-xs font-bold text-pc-verde-700">-{desconto}%</span>}
        </p>
        <p className="text-xs text-pc-texto-suave">
          {item.promocao_ate ? `Promoção até ${formatarDataISO(item.promocao_ate)}` : "Promoção sem data de fim"}
        </p>
      </>
    );
  }
  return (
    <>
      <p className="font-bold text-pc-verde-700">{formatarMoeda(item.preco)}</p>
      {temPromocao && <p className="text-xs font-semibold text-amber-800">Promoção encerrada</p>}
    </>
  );
}
