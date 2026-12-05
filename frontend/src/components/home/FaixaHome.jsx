import { RotateCcw } from "lucide-react";
import { PainelSecaoHome } from "./PainelSecaoHome";

/**
 * Faixa horizontal da home (lojas, destaques ou serviços), no painel verde-claro só se destaque, com
 * título, "Ver todos" e os estados carregando, vazio e erro. `larguraItem` é a largura de cada card.
 */
export function FaixaHome({ titulo, icone, verMais, destaque = false, faixa, larguraItem, alturaEsqueleto, vazio, aoTentarDeNovo, renderItem }) {
  const { itens, estado } = faixa;

  return (
    <PainelSecaoHome titulo={titulo} icone={icone} verTodos={verMais} destaque={destaque}>
      {estado === "carregando" && (
        <div className="flex gap-3 overflow-hidden" aria-busy="true" aria-label={`Carregando ${titulo.toLowerCase()}`}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={`${larguraItem} ${alturaEsqueleto} shrink-0 animate-pulse rounded-pc-card bg-white shadow-pc-card motion-reduce:animate-none`} />
          ))}
        </div>
      )}

      {estado === "vazio" && <p className="rounded-pc-card bg-white p-4 text-sm text-pc-texto-suave shadow-pc-card">{vazio}</p>}

      {estado === "erro" && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-pc-card bg-white p-4 text-sm shadow-pc-card">
          <span>Não foi possível carregar agora.</span>
          <button
            type="button"
            onClick={aoTentarDeNovo}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-pc-pill px-3 font-semibold text-pc-verde-700 hover:bg-pc-verde-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pc-verde-700"
          >
            <RotateCcw size={16} aria-hidden="true" /> Tentar de novo
          </button>
        </div>
      )}

      {estado === "ok" && (
        // -mx/px: a rolagem lateral vai até a borda (do painel; no celular, da tela) e o primeiro card começa alinhado ao título.
        <ul className={`-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 ${destaque ? "" : "md:mx-0 md:scroll-px-0 md:px-0"}`}>
          {itens.map((item) => (
            <li key={item.id} className={`${larguraItem} shrink-0 snap-start`}>
              {renderItem(item)}
            </li>
          ))}
        </ul>
      )}
    </PainelSecaoHome>
  );
}
