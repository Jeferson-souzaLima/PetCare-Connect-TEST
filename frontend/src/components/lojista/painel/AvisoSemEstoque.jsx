import { Link } from "react-router-dom";
import { ChevronRight, PackageX } from "lucide-react";
import { PRODUTOS_SEM_ESTOQUE } from "../itensMenuLojista";

/** Aviso do painel quando há produtos ativos sem estoque (fora da vitrine). Abre a lista já filtrada. */
export function AvisoSemEstoque({ total }) {
  if (!total) return null;
  return (
    <Link
      to={PRODUTOS_SEM_ESTOQUE}
      className="flex items-center gap-3 rounded-pc-card bg-amber-50 p-4 text-amber-950 shadow-pc-card ring-1 ring-amber-200 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/60"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100">
        <PackageX aria-hidden="true" className="h-6 w-6 text-amber-700" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">
          {total === 1 ? "1 produto sem estoque" : `${total} produtos sem estoque`}
        </span>
        <span className="block text-sm text-amber-900">Não aparece{total === 1 ? "" : "m"} para os clientes até você repor.</span>
      </span>
      <span className="hidden shrink-0 text-sm font-semibold sm:inline">Repor estoque</span>
      <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0" />
    </Link>
  );
}
