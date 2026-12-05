import { Star } from "lucide-react";
import { descontoPercentual } from "@/utils/precoProduto";
import { SeloDesconto } from "./PrecoPromocional";

/**
 * Selos do canto da foto do produto, cada um com regra real: o desconto da promoção que está
 * valendo e "Mais vendido" (entre os 3 mais vendidos da loja nos últimos 30 dias, calculado na API).
 */
export function SelosProduto({ produto, className = "" }) {
  const maisVendido = produto?.mais_vendido === true;
  if (!maisVendido && !descontoPercentual(produto)) return null;
  return (
    <div className={`pointer-events-none flex flex-col items-start gap-1 ${className}`}>
      <SeloDesconto produto={produto} />
      {maisVendido && (
        <span className="inline-flex items-center gap-1 rounded-pc-pill bg-pc-lima px-2 py-0.5 text-xs font-bold text-pc-verde-900">
          <Star size={12} aria-hidden="true" className="fill-current" /> Mais vendido
        </span>
      )}
    </div>
  );
}
