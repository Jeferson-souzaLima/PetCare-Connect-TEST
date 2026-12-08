import { useState } from "react";
import { Store } from "lucide-react";
import { MolduraPatrocinado } from "@/components/cards/MolduraPatrocinado";
import { PrecoAnterior } from "@/components/ui/PrecoPromocional";
import { getMediaUrl } from "@/services/mediaUrl";
import { formatarMoeda } from "@/utils/formatadores";

/** Banner do produto impulsionado (pago pela loja): preço de hoje, loja e a foto do produto inteira, acima do botão. */
export function BannerProdutoPatrocinado({ produto }) {
  const imagem = getMediaUrl(produto.imagens?.[0]?.caminho);
  const [fotoFalhou, setFotoFalhou] = useState(false);

  return (
    <MolduraPatrocinado
      tipo="produto"
      item={produto}
      acao={{ rotulo: "Ver produto", destino: `/produtos/${produto.id}` }}
      detalhes={
        <>
          <p className="flex flex-wrap items-baseline gap-x-1.5">
            <PrecoAnterior produto={produto} />
            <span className="text-lg font-bold text-pc-verde-900">{formatarMoeda(produto.preco)}</span>
          </p>
          {produto.loja?.nome && (
            <p className="flex items-center gap-1 text-xs text-pc-texto-suave sm:text-sm">
              <Store size={14} aria-hidden="true" className="shrink-0" />
              <span className="truncate">{produto.loja.nome}</span>
            </p>
          )}
        </>
      }
      foto={
        imagem && !fotoFalhou ? (
          <span className="absolute inset-0 bg-white px-4 pb-16 pt-4 [mask-image:linear-gradient(to_right,transparent,black_25%)]">
            <img src={imagem} alt="" loading="lazy" onError={() => setFotoFalhou(true)} className="h-full w-full object-contain" />
          </span>
        ) : null
      }
    />
  );
}
