import { getMediaUrl, IMAGEM_PADRAO_LOJA } from "@/services/mediaUrl";
import { Link } from "react-router-dom";
import { MapPin, Store, Truck } from "lucide-react";
import { FavoriteButton } from "../ui/FavoriteButton";
import { formatarDistancia } from "@/utils/formatarDistancia";

/** "Entrega e retirada" quando a loja entrega de verdade (ativou e está no mapa); senão, só retirada. */
function ModoDeRecebimento({ entregaAtiva }) {
  if (entregaAtiva === undefined || entregaAtiva === null) return null;
  const entrega = entregaAtiva === true || Number(entregaAtiva) === 1;
  const Icone = entrega ? Truck : Store;
  return (
    <span className="inline-flex items-center gap-1">
      <Icone size={13} aria-hidden="true" /> {entrega ? "Entrega e retirada" : "Retirada na loja"}
    </span>
  );
}

/** Card de loja: logo, nome, distância, como recebe o pedido e "Conhecer loja". */
export function LojaCard({
  loja,
  className = "",
}) {

  const imagemUrl = getMediaUrl(loja.imagem, IMAGEM_PADRAO_LOJA);
  const distancia = formatarDistancia(loja.distancia);

  return (
    <Link
      to={`/lojas/${loja.id}`}
      className={`relative flex w-full items-center gap-3 rounded-pc-card bg-white p-3 shadow-pc-card transition hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40 ${className}`}
    >

      <FavoriteButton
        tipo="loja"
        referenciaId={loja.id}
        className="absolute top-2 right-2 z-10"
      />

      <img
        src={imagemUrl}
        alt=""
        // Logos costumam ter o nome escrito: object-contain mostra o logo inteiro, sem cortar o texto.
        className="h-20 w-20 shrink-0 rounded-xl bg-white object-contain p-1 ring-1 ring-black/5"
        onError={(e) => {
          // Troca uma vez só: se a imagem padrão também falhar, não entra em loop.
          if (!e.currentTarget.src.endsWith(IMAGEM_PADRAO_LOJA)) e.currentTarget.src = IMAGEM_PADRAO_LOJA;
        }}
      />

      {/* pr-9: o nome não passa por baixo do coração de favoritar */}
      <div className="flex min-w-0 flex-1 flex-col pr-9">
        <p className="line-clamp-2 font-bold leading-tight text-pc-texto">{loja.nome_fantasia}</p>

        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-pc-texto-suave">
          {distancia && (
            <span className="inline-flex items-center gap-1 font-semibold text-pc-verde-700">
              <MapPin size={13} aria-hidden="true" /> {distancia}
            </span>
          )}
          <ModoDeRecebimento entregaAtiva={loja.entrega_ativa} />
        </p>

        <span className="mt-2 w-fit rounded-pc-pill bg-pc-verde-900 px-3 py-1.5 text-xs font-semibold text-white">Conhecer loja</span>
      </div>

    </Link>
  );
}
