import { Link } from "react-router-dom";
import { CalendarDays, Clock } from "lucide-react";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { FotoServico } from "@/components/servicos/FotoServico";
import { formatarMoeda } from "@/utils/formatadores";

/**
 * Card de serviço na página da loja, no tamanho do card de produto da home: foto do serviço
 * (ou logo), nome, duração, preço e "Agendar". indisponivel: a loja não recebe online.
 */
export function ServicoCardLoja({ servico, indisponivel }) {
  const agendar = `/agendar/${servico.loja_id}/${servico.id}`;

  return (
    <article className="relative flex h-full flex-col rounded-pc-card bg-white p-3 shadow-pc-card">
      {indisponivel && (
        <span className="pointer-events-none absolute right-2 top-2 z-10 rounded-pc-pill bg-black/45 px-2 py-0.5 text-xs font-semibold text-white">Indisponível</span>
      )}
      <FavoriteButton tipo="servico" referenciaId={servico.id} pequeno className={`absolute right-2 z-10 ${indisponivel ? "top-9" : "top-2"}`} />

      <FotoServico servico={servico} className="h-28 rounded-xl" />
      <h3 className="mt-2 line-clamp-2 text-sm font-semibold text-pc-texto">{servico.nome}</h3>
      {servico.duracao_min > 0 && (
        <p className="mt-0.5 flex items-center gap-1 text-xs text-pc-texto-suave">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {servico.duracao_min} min
        </p>
      )}

      <div className="mt-auto pt-2">
        <p className="text-base font-bold text-pc-verde-900">{formatarMoeda(servico.preco)}</p>
        {indisponivel ? (
          <span className="mt-2 flex min-h-[40px] items-center justify-center rounded-xl bg-gray-100 text-sm font-semibold text-gray-500">Indisponível online</span>
        ) : (
          <Link
            to={agendar}
            className="mt-2 flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-pc-verde-700 text-sm font-semibold text-white hover:bg-pc-verde-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40"
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            Agendar<span className="sr-only"> {servico.nome}</span>
          </Link>
        )}
      </div>
    </article>
  );
}
