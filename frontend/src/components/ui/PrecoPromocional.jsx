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

const CORES_DESCONTO = {
  verde: "bg-pc-verde-700 text-white",
  amarelo: "bg-amber-300 text-amber-950",
};

/** Selo "-20%": o desconto real da promoção que está valendo. cor: "verde" (cards) | "amarelo" (Ofertas Especiais). */
export function SeloDesconto({ produto, cor = "verde", className = "" }) {
  const desconto = descontoPercentual(produto);
  if (!desconto) return null;
  return (
    <span className={`rounded-pc-pill px-2 py-0.5 text-xs font-bold ${CORES_DESCONTO[cor]} ${className}`}>
      -{desconto}%<span className="sr-only"> de desconto</span>
    </span>
  );
}
