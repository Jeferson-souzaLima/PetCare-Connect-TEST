import { useEffect, useRef, useState } from "react";
import { CircleCheck, CircleMinus, CirclePause, Megaphone, Pencil, Power, Settings, Trash2 } from "lucide-react";
import { SeloEmBreve } from "@/components/lojista/ItemMenuLojista";
import { formatarMoeda } from "@/utils/formatadores";

const FOCO = "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40";

const SELOS = {
  ativo: { rotulo: "Ativo", icone: CircleCheck, classe: "bg-pc-verde-100 text-pc-verde-700", iconeClasse: "fill-pc-verde-700 text-white" },
  sem_estoque: { rotulo: "Sem estoque", icone: CircleMinus, classe: "bg-amber-100 text-amber-800", iconeClasse: "fill-amber-500 text-amber-100" },
  inativo: { rotulo: "Inativo", icone: CirclePause, classe: "bg-gray-100 text-gray-700", iconeClasse: "" },
};

/** Selo do item: "ativo" | "sem_estoque" | "inativo". */
function Selo({ tipo }) {
  const { rotulo, icone: Icone, classe, iconeClasse } = SELOS[tipo];
  return (
    <span className={`inline-flex items-center gap-1 rounded-pc-pill px-2.5 py-0.5 text-xs font-semibold ${classe}`}>
      <Icone size={14} aria-hidden="true" className={iconeClasse} /> {rotulo}
    </span>
  );
}

/** Engrenagem com as ações do item (editar, impulsionar, ativar/desativar, excluir). Fecha com Esc ou clique fora. impulsionarEmBreve: mostra "Impulsionar" desabilitado. */
function MenuAcoes({ item, aoEditar, aoImpulsionar, impulsionarEmBreve, aoAlternarAtivo, aoExcluir }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!aberto) return undefined;
    const fecharFora = (evento) => !ref.current?.contains(evento.target) && setAberto(false);
    const fecharEsc = (evento) => evento.key === "Escape" && setAberto(false);
    document.addEventListener("pointerdown", fecharFora);
    document.addEventListener("keydown", fecharEsc);
    return () => {
      document.removeEventListener("pointerdown", fecharFora);
      document.removeEventListener("keydown", fecharEsc);
    };
  }, [aberto]);

  const acao = (fn) => () => {
    setAberto(false);
    fn(item);
  };
  const ITEM = `flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-pc-verde-100 ${FOCO}`;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setAberto((valor) => !valor)}
        aria-expanded={aberto}
        aria-haspopup="menu"
        aria-label={`Ações de ${item.nome}`}
        className={`flex h-10 w-10 items-center justify-center rounded-full bg-pc-verde-100 text-pc-verde-700 hover:bg-[#d5ead0] ${FOCO}`}
      >
        <Settings size={20} aria-hidden="true" />
      </button>
      {aberto && (
        <div role="menu" className="absolute right-0 top-11 z-20 w-48 overflow-hidden rounded-xl bg-white py-1 shadow-lg ring-1 ring-black/5">
          <button type="button" role="menuitem" onClick={acao(aoEditar)} className={`${ITEM} text-pc-texto`}>
            <Pencil size={16} aria-hidden="true" /> Editar
          </button>
          {aoImpulsionar && (
            <button
              type="button"
              role="menuitem"
              disabled={impulsionarEmBreve}
              onClick={acao(aoImpulsionar)}
              className={`${ITEM} ${impulsionarEmBreve ? "pointer-events-none text-gray-400" : "text-pc-texto"}`}
            >
              <Megaphone size={16} aria-hidden="true" className="shrink-0" /> Impulsionar
              {impulsionarEmBreve && <SeloEmBreve />}
            </button>
          )}
          <button type="button" role="menuitem" onClick={acao(aoAlternarAtivo)} className={`${ITEM} text-pc-texto`}>
            <Power size={16} aria-hidden="true" /> {Number(item.ativo) ? "Desativar" : "Ativar"}
          </button>
          <button type="button" role="menuitem" onClick={acao(aoExcluir)} className={`${ITEM} text-red-700`}>
            <Trash2 size={16} aria-hidden="true" /> Excluir
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Item do catálogo do lojista (produto ou serviço): imagem, nome, preço, detalhe
 * ("10 em estoque", "30 min"), selo e as ações da engrenagem. "preco" substitui o preço
 * simples (ex.: produto em promoção); "destaque" aparece ao lado do selo (ex.: impulsionado).
 */
export function CartaoItemCatalogo({ item, imagem, preco, detalhe, selo, destaque, ...acoes }) {
  return (
    <article className="flex items-center gap-4 rounded-[22px] bg-white p-4 shadow-pc-card">
      {imagem}
      <div className="min-w-0 flex-1">
        <h2 className="font-bold text-pc-texto [overflow-wrap:anywhere]">{item.nome}</h2>
        {preco ?? <p className="font-bold text-pc-verde-700">{formatarMoeda(item.preco)}</p>}
        <p className="text-sm text-pc-texto-suave">{detalhe}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <Selo tipo={selo} />
          {destaque}
        </div>
      </div>
      <div className="self-start">
        <MenuAcoes item={item} {...acoes} />
      </div>
    </article>
  );
}
