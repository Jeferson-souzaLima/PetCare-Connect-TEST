import { Link } from "react-router-dom";
import { useCategoriasProduto } from "@/hooks/useCategoriasProduto";
import { IconeCategoria, IconeMaisCategorias } from "./IconesCategoria";

/** Quantas categorias cabem na grade (2 linhas de 4, a última é "Mais categorias"). */
const NA_GRADE = 7;

const ATALHO =
  "flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl border border-black/5 bg-white px-1 py-2 text-center text-[11px] font-medium leading-tight text-pc-texto shadow-pc-card transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40 sm:min-h-[76px] sm:text-sm";

/**
 * Grade de categorias da home (como no mockup): as 7 primeiras categorias de produto e
 * "Mais categorias", que abre Produtos com todas. Cada uma abre Produtos já filtrado.
 */
export function AtalhosCategorias() {
  const { categorias } = useCategoriasProduto();
  const atalhos = categorias?.slice(0, NA_GRADE);

  return (
    <nav aria-label="Categorias de produtos">
      <ul className="grid grid-cols-4 gap-2 sm:gap-3">
        {atalhos
          ? atalhos.map(({ slug, nome }) => (
              <li key={slug}>
                <Link to={`/produtos?categoria=${slug}`} className={ATALHO}>
                  <IconeCategoria slug={slug} size={22} strokeWidth={1.75} className="h-[22px] w-[22px] text-pc-verde-700 sm:h-7 sm:w-7" />
                  {nome}
                </Link>
              </li>
            ))
          : Array.from({ length: NA_GRADE }, (_, i) => (
              <li key={i} aria-hidden="true" className="min-h-[64px] animate-pulse rounded-xl bg-white shadow-pc-card motion-reduce:animate-none sm:min-h-[76px]" />
            ))}
        <li>
          <Link to="/produtos" className={ATALHO}>
            <IconeMaisCategorias size={22} strokeWidth={1.75} className="h-[22px] w-[22px] text-pc-verde-700 sm:h-7 sm:w-7" />
            Mais Categorias
          </Link>
        </li>
      </ul>
    </nav>
  );
}
