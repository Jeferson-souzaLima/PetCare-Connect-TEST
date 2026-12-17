import { Link } from "react-router-dom";
import { ArrowLeft, ChevronRight, FileSpreadsheet, Images, Info, Plus, Search } from "lucide-react";

const FOCO = "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40";

/** Cabeçalho verde-claro das páginas de catálogo do lojista, com "Voltar ao painel" e ilustração 3D. */
export function CabecalhoCatalogo({ titulo, subtitulo, imagem }) {
  return (
    <header className="flex items-center gap-3 overflow-hidden rounded-[22px] bg-pc-verde-100 p-5 shadow-pc-card sm:p-6">
      <div className="min-w-0 flex-1">
        <Link to="/perfil-lojista" className={`inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-pc-verde-700 hover:underline ${FOCO}`}>
          <ArrowLeft size={18} aria-hidden="true" />
          Voltar ao painel
        </Link>
        <h1 className="mt-2 text-3xl font-bold text-pc-verde-700 sm:text-4xl">{titulo}</h1>
        <p className="mt-1 text-pc-texto">{subtitulo}</p>
      </div>
      <img src={imagem} alt="" className="h-24 w-24 shrink-0 object-contain sm:h-32 sm:w-32" />
    </header>
  );
}

function BotaoAtalho({ aoClicar, Icone, children }) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-pc-pill px-2 text-sm font-semibold text-pc-verde-700 hover:bg-pc-verde-100 ${FOCO}`}
    >
      <Icone size={18} aria-hidden="true" />
      {children}
    </button>
  );
}

/** Botão "Novo" e busca (lado a lado também no celular) e, opcionais, os atalhos de importar planilha e enviar fotos em lote. */
export function BarraCatalogo({ rotuloNovo, aoNovo, busca, aoBuscar, placeholder, aoImportar, aoEnviarFotos }) {
  return (
    <div className="space-y-2">
      <div className="flex gap-2 sm:gap-3">
        <button
          type="button"
          onClick={aoNovo}
          className={`inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-pc-pill bg-pc-verde-900 px-4 font-semibold text-white hover:bg-pc-verde-700 sm:gap-2 sm:px-6 ${FOCO}`}
        >
          <Plus size={22} aria-hidden="true" />
          {rotuloNovo}
        </button>
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{placeholder}</span>
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-pc-texto-suave" />
          <input
            type="search"
            value={busca}
            onChange={(evento) => aoBuscar(evento.target.value)}
            placeholder={placeholder}
            className="h-12 w-full rounded-pc-pill border border-gray-200 bg-white pl-10 pr-3 text-sm text-pc-texto shadow-pc-card placeholder:text-pc-texto-suave focus:outline-none focus-visible:ring-2 focus-visible:ring-pc-verde-700 sm:text-base"
          />
        </label>
      </div>
      {(aoImportar || aoEnviarFotos) && (
        <div className="flex flex-wrap justify-end gap-1">
          {aoImportar && (
            <BotaoAtalho aoClicar={aoImportar} Icone={FileSpreadsheet}>
              Importar planilha
            </BotaoAtalho>
          )}
          {aoEnviarFotos && (
            <BotaoAtalho aoClicar={aoEnviarFotos} Icone={Images}>
              Enviar fotos em lote
            </BotaoAtalho>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Filtros da lista (Todos, Ativos, Sem estoque, Inativos) com a contagem de cada um.
 * "Sem estoque" fica em destaque quando há itens nele.
 */
export function FiltrosCatalogo({ filtros, contagem, ativo, aoFiltrar }) {
  return (
    <div role="group" aria-label="Filtrar lista" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {filtros.map(({ id, rotulo }) => {
        const selecionado = id === ativo;
        const alerta = id === "sem_estoque" && contagem[id] > 0;
        const cor = selecionado
          ? "bg-pc-verde-900 text-white"
          : alerta
            ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
            : "bg-white text-pc-texto shadow-pc-card hover:bg-pc-verde-100";
        return (
          <button
            key={id}
            type="button"
            aria-pressed={selecionado}
            onClick={() => aoFiltrar(id)}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pc-pill px-4 text-sm font-semibold ${cor} ${FOCO}`}
          >
            {rotulo}
            <span className={`rounded-pc-pill px-1.5 text-xs ${selecionado ? "bg-white/20" : alerta ? "bg-amber-500 text-white" : "bg-gray-100"}`}>
              {contagem[id] ?? 0}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Dica no fim da lista, que leva à Ajuda do lojista. */
export function DicaCatalogo({ texto }) {
  return (
    <Link
      to="/lojista/ajuda-suporte"
      className={`flex items-center gap-3 rounded-[22px] bg-pc-verde-100 p-4 text-sm text-pc-texto shadow-pc-card hover:bg-[#d5ead0] ${FOCO}`}
    >
      <Info size={24} aria-hidden="true" className="shrink-0 text-pc-verde-700" />
      <span className="flex-1">{texto}</span>
      <ChevronRight size={22} aria-hidden="true" className="shrink-0" />
    </Link>
  );
}

/** Lista com os estados vazio, sem resultado (da busca ou do filtro) e carregando. */
export function ListaCatalogo({ rotulo, carregando, total, itens, busca, vazio, semResultado = "Nenhum item neste filtro.", children }) {
  const AVISO = "rounded-[22px] bg-white p-6 text-center text-pc-texto-suave shadow-pc-card";
  return (
    <section aria-label={rotulo} className="grid gap-3">
      {carregando ? (
        <p className="py-6 text-center text-pc-texto-suave">Carregando...</p>
      ) : total === 0 ? (
        <p className={AVISO}>{vazio}</p>
      ) : itens.length === 0 ? (
        <p className={AVISO}>{busca.trim() ? <>Nada encontrado para &quot;{busca.trim()}&quot;.</> : semResultado}</p>
      ) : (
        children
      )}
    </section>
  );
}
