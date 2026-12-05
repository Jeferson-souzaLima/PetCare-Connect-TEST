import { useId } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

const FOCO = "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40";

/**
 * Seção da home: título com ícone e "Ver todos" no topo, o conteúdo embaixo.
 * destaque: painel verde-claro, só para as vitrines (Destaques da Semana, Ofertas Especiais...);
 * no celular ele vai de borda a borda. As seções comuns ficam no fundo da página, para o
 * verde continuar chamando atenção.
 */
export function PainelSecaoHome({ titulo, icone: Icone, verTodos, textoVerTodos = "Ver todos", destaque = false, children }) {
  const tituloId = useId();
  const fundo = destaque
    ? "bg-gradient-to-b from-[#E3F2DF] to-[#EEF7EB] px-4 py-3 max-md:-mx-4 md:rounded-[22px] md:py-4 md:shadow-pc-card"
    : "";
  return (
    <section aria-labelledby={tituloId} className={fundo}>
      <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
        <h2 id={tituloId} className="flex items-center gap-2 text-lg font-bold text-pc-verde-900 md:text-xl">
          <Icone size={22} aria-hidden="true" className="shrink-0 text-pc-verde-700" />
          {titulo}
        </h2>
        {verTodos && (
          <Link to={verTodos} className={`inline-flex min-h-[40px] shrink-0 items-center gap-0.5 rounded-lg text-sm font-semibold text-pc-texto hover:text-pc-verde-700 ${FOCO}`}>
            {textoVerTodos} <ChevronRight size={16} aria-hidden="true" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
