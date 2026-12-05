import { useState } from "react";
import { Link } from "react-router-dom";
import { Clock, Scissors } from "lucide-react";
import { getMediaUrl } from "@/services/mediaUrl";
import { formatarMoeda } from "@/utils/formatadores";
import { imagemPadraoServico } from "@/utils/servicos";

/**
 * Serviço no feed, em linha e sempre do mesmo tamanho: miniatura (a imagem do tipo de serviço,
 * ou o logo da loja), nome, loja, duração, preço e "Agendar". O banner grande fica para o impulsionado.
 */
export function ServicoLinhaFeed({ servico }) {
  const [imagemFalhou, setImagemFalhou] = useState(false);
  const imagem = imagemPadraoServico(servico.nome)?.celular || getMediaUrl(servico.loja_imagem);

  return (
    <Link
      to={`/agendar/${servico.loja_id}/${servico.id}`}
      className="flex items-center gap-3 rounded-pc-card bg-white p-3 shadow-pc-card transition hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40"
    >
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
      <span className="shrink-0 rounded-pc-pill bg-pc-verde-900 px-3 py-2 text-sm font-semibold text-white sm:px-4">Agendar</span>
    </Link>
  );
}
