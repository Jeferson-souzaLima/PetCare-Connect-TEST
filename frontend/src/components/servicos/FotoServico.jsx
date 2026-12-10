import { useState } from "react";
import { getMediaUrl, IMAGEM_PADRAO_LOJA } from "@/services/mediaUrl";

/**
 * Foto do serviço (cobre o espaço) ou, sem ela, a logo da loja inteira e centralizada.
 * A logo vem como loja_imagem (feed, listas) ou loja_logo (busca, favoritos).
 * className: tamanho e forma do quadro; classeFoto: só para a foto própria (ex.: máscara do banner).
 */
export function FotoServico({ servico, className = "", classeFoto = "", alt = "" }) {
  const [falhas, setFalhas] = useState(0);
  const foto = getMediaUrl(servico.imagem);
  const logo = getMediaUrl(servico.loja_imagem ?? servico.loja_logo, IMAGEM_PADRAO_LOJA);
  const opcoes = [foto, logo, IMAGEM_PADRAO_LOJA].filter(Boolean);
  const src = opcoes[Math.min(falhas, opcoes.length - 1)];
  const propria = Boolean(foto) && src === foto;

  return (
    <span className={`block overflow-hidden ${propria ? "bg-pc-verde-100" : "bg-white"} ${className}`}>
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFalhas((n) => (n < opcoes.length - 1 ? n + 1 : n))}
        className={propria ? `h-full w-full object-cover ${classeFoto}` : "h-full w-full object-contain p-[12%]"}
      />
    </span>
  );
}
