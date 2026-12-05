import { formatarMoeda } from "@/utils/formatadores";
import { descontoPercentual, emPromocao } from "@/utils/precoProduto";

/** "de R$ 89,90" riscado e discreto, só enquanto a promoção vale. */
export function PrecoAnterior({ produto, className = "" }) {
  if (!emPromocao(produto)) return null;
  return (
    <span className={`text-xs text-pc-texto-suave ${className}`}>
      de <s>{formatarMoeda(produto.preco_original)}</s>
      <span className="sr-only"> por</span>
    </span>
  );
}

/** Selo "-20%": o desconto real da promoção que está valendo. */
export function SeloDesconto({ produto, className = "" }) {
  const desconto = descontoPercentual(produto);
  if (!desconto) return null;
  return (
    <span className={`rounded-pc-pill bg-pc-verde-700 px-2 py-0.5 text-xs font-bold text-white ${className}`}>
      -{desconto}%<span className="sr-only"> de desconto</span>
    </span>
  );
}
