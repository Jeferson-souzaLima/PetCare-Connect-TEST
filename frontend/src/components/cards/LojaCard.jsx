import { getMediaUrl, IMAGEM_PADRAO_LOJA } from "@/services/mediaUrl";
import { Link } from "react-router-dom";
import { BadgeCheck, ChevronRight, MapPin } from "lucide-react";
import { FavoriteButton } from "../ui/FavoriteButton";
import { formatarDistancia } from "@/utils/formatarDistancia";

/** "Entrega e Retirada" quando a loja entrega de verdade (ativou e está no mapa); senão, só retirada. */
function textoRecebimento(entregaAtiva) {
  if (entregaAtiva === undefined || entregaAtiva === null) return null;
  return entregaAtiva === true || Number(entregaAtiva) === 1 ? "Entrega e Retirada" : "Retirada na loja";
}

/**
 * Card de loja (como no mockup): foto, nome com o selo de loja aprovada, distância, como recebe o
 * pedido, "Parceira PetCare Connect", favoritar e "Conhecer loja". Só lojas aprovadas pela PetCare
 * aparecem para o cliente, por isso o selo e a etiqueta valem para todas as lojas listadas.
 */
export function LojaCard({
  loja,
  className = "",
}) {

  const imagemUrl = getMediaUrl(loja.imagem, IMAGEM_PADRAO_LOJA);
  const distancia = formatarDistancia(loja.distancia);
  const recebimento = textoRecebimento(loja.entrega_ativa);
  const detalhes = [distancia, recebimento].filter(Boolean).join(" • ");

  return (
    <article className={`relative flex w-full items-center gap-2.5 rounded-pc-card bg-white p-2.5 shadow-pc-card ${className}`}>
      <Link
        to={`/lojas/${loja.id}`}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40"
      >
        <img
          src={imagemUrl}
          alt=""
          className="h-16 w-16 shrink-0 rounded-xl bg-pc-fundo object-cover"
          onError={(e) => {
            // Troca uma vez só: se a imagem padrão também falhar, não entra em loop.
            if (!e.currentTarget.src.endsWith(IMAGEM_PADRAO_LOJA)) e.currentTarget.src = IMAGEM_PADRAO_LOJA;
          }}
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1">
            <span className="line-clamp-2 text-sm font-bold leading-tight text-pc-texto">{loja.nome_fantasia}</span>
            <BadgeCheck size={16} aria-label="Loja aprovada pela PetCare" className="shrink-0 fill-pc-verde-700 text-white" />
          </span>
          {detalhes && (
            <span className="mt-0.5 flex items-center gap-1 text-[11px] text-pc-texto-suave">
              <MapPin size={12} aria-hidden="true" className="shrink-0" />
              <span className="truncate">{detalhes}</span>
            </span>
          )}
          <span className="mt-1.5 inline-block max-w-full truncate whitespace-nowrap rounded-pc-pill bg-pc-verde-100 px-1.5 py-0.5 text-[10px] font-semibold text-pc-verde-700">
            Parceira PetCare Connect
          </span>
        </span>
      </Link>

      <FavoriteButton tipo="loja" referenciaId={loja.id} pequeno className="absolute left-1.5 top-1.5 z-10" />
      <div className="shrink-0">
        <Link
          to={`/lojas/${loja.id}`}
          className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-pc-pill bg-pc-verde-900 py-2 pl-2.5 pr-1.5 text-xs font-semibold text-white hover:bg-pc-verde-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40"
        >
          Conhecer loja <ChevronRight size={14} aria-hidden="true" />
          <span className="sr-only"> {loja.nome_fantasia}</span>
        </Link>
      </div>
    </article>
  );
}
