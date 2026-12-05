import { useState } from "react";
import { Link } from "react-router-dom";
import { Clock, Scissors } from "lucide-react";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { getMediaUrl } from "@/services/mediaUrl";
import { formatarMoeda } from "@/utils/formatadores";
import { imagemPadraoServico } from "@/utils/servicos";

/**
 * Serviço em linha (feed e faixa de serviços), sempre do mesmo tamanho: miniatura (a imagem do
 * tipo de serviço, ou o logo da loja), nome, loja, duração, preço, favoritar e "Agendar".
 * O banner grande fica para o serviço impulsionado.
 */
export function ServicoLinhaFeed({ servico }) {
  const [imagemFalhou, setImagemFalhou] = useState(false);
  const imagem = imagemPadraoServico(servico.nome)?.celular || getMediaUrl(servico.loja_imagem);
  const agendar = `/agendar/${servico.loja_id}/${servico.id}`;

  return (
    <article className="relative flex items-center gap-3 rounded-pc-card bg-white p-3 shadow-pc-card transition hover:shadow-md">
      <Link to={agendar} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-pc-verde-100">
          {imagem && !imagemFalhou ? (
            <img src={imagem} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setImagemFalhou(true)} />
          ) : (
            <Scissors size={26} aria-hidden="true" className="text-pc-verde-700" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-semibold leading-tight text-pc-texto">{servico.nome}</span>
          {servico.loja_nome && <span className="block truncate text-xs text-pc-texto-suave">{servico.loja_nome}</span>}
          <span className="mt-1 flex flex-wrap items-center gap-x-2 text-sm">
            {servico.duracao_min > 0 && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-pc-texto-suave">
                <Clock size={14} aria-hidden="true" /> {servico.duracao_min} min
              </span>
            )}
            <span className="whitespace-nowrap font-bold text-pc-verde-900">{formatarMoeda(servico.preco)}</span>
          </span>
        </span>
      </Link>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <FavoriteButton tipo="servico" referenciaId={servico.id} />
        <Link
          to={agendar}
          className="rounded-pc-pill bg-pc-verde-900 px-3 py-2 text-sm font-semibold text-white hover:bg-pc-verde-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40 sm:px-4"
        >
          Agendar<span className="sr-only"> {servico.nome}</span>
        </Link>
      </div>
    </article>
  );
}
