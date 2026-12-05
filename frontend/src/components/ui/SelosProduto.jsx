import { Flame, Star } from "lucide-react";
import { descontoPercentual } from "@/utils/precoProduto";
import { SeloDesconto } from "./PrecoPromocional";

/**
 * Selos do canto esquerdo da foto do produto, cada um com regra real: "Oferta" (promoção
 * valendo) e "Mais vendido" (entre os 3 mais vendidos da loja nos últimos 30 dias, calculado
 * na API). comDesconto: o "-N%" entra junto (cards sem lugar para ele no canto direito).
 */
export function SelosProduto({ produto, comDesconto = false, className = "" }) {
  const oferta = Boolean(descontoPercentual(produto));
  const maisVendido = produto?.mais_vendido === true;
  if (!oferta && !maisVendido) return null;
  return (
    <div className={`pointer-events-none flex flex-col items-start gap-1 ${className}`}>
      {oferta && (
        <span className="inline-flex items-center gap-1 rounded-pc-pill bg-orange-500 px-2 py-0.5 text-xs font-bold text-white">
          <Flame size={12} aria-hidden="true" className="fill-current" /> Oferta
        </span>
      )}
      {maisVendido && (
        <span className="inline-flex items-center gap-1 rounded-pc-pill bg-pc-lima px-2 py-0.5 text-xs font-bold text-pc-verde-900">
          <Star size={12} aria-hidden="true" className="fill-current" /> Mais vendido
        </span>
      )}
      {comDesconto && <SeloDesconto produto={produto} />}
    </div>
  );
}
