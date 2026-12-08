import { Link } from "react-router-dom";
import { PawPrint } from "lucide-react";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { textoSemMarkdown } from "@/utils/formatadores";

/**
 * Moldura dos banners pagos (serviço ou produto), como no mockup: patinha, nome, descrição,
 * detalhes e a foto à direita com o botão sobre ela. Sempre com o selo "Patrocinado", para o
 * cliente saber que é anúncio. Sem foto, o botão fica embaixo do texto.
 */
export function MolduraPatrocinado({ tipo, item, detalhes, foto, acao }) {
  const descricao = item.descricao ? textoSemMarkdown(item.descricao) : "";
  const botao = (classe) => (
    <Link
      to={acao.destino}
      className={`inline-flex min-h-[40px] items-center whitespace-nowrap rounded-pc-pill bg-pc-verde-900 px-5 text-sm font-semibold text-white shadow-md hover:bg-pc-verde-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40 ${classe}`}
    >
      {acao.rotulo}
      <span className="sr-only"> {item.nome}</span>
    </Link>
  );

  return (
    <article className="relative flex min-h-[168px] overflow-hidden rounded-[22px] bg-gradient-to-r from-pc-verde-100 via-pc-verde-100 to-[#d5ead0] shadow-pc-card">
      <span className="absolute left-3 top-3 z-10 rounded-pc-pill bg-white/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-pc-texto-suave">
        Patrocinado
      </span>

      <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-center gap-1.5 p-4 pt-9 sm:p-5 sm:pt-10">
        <div className="flex items-center gap-2.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-pc-verde-900 text-white">
            <PawPrint size={22} aria-hidden="true" />
          </span>
          <h3 className="line-clamp-2 pb-0.5 text-xl font-bold leading-tight text-pc-verde-900">{item.nome}</h3>
        </div>
        {descricao && <p className="line-clamp-2 text-sm text-pc-texto">{descricao}</p>}
        {detalhes}
        {!foto && botao("mt-2 self-start")}
      </div>

      {foto && (
        <div className="relative w-[44%] shrink-0">
          {foto}
          {botao("absolute bottom-3 right-3")}
        </div>
      )}

      <FavoriteButton tipo={tipo} referenciaId={item.id} pequeno className="absolute right-3 top-3 z-10" />
    </article>
  );
}
