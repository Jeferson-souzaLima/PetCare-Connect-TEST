import { useState } from "react";
import { Link } from "react-router-dom";
import { Clock, PawPrint } from "lucide-react";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { ImagemSite } from "@/components/ui/ImagemSite";
import { getMediaUrl } from "@/services/mediaUrl";
import { formatarMoeda, textoSemMarkdown } from "@/utils/formatadores";
import { imagemPadraoServico } from "@/utils/servicos";

/**
 * Banner do serviço impulsionado (pago pela loja): foto grande, nome, descrição, duração, loja
 * e "Agendar". Sempre com o selo "Patrocinado", para o cliente saber que é anúncio.
 */
export function BannerPatrocinado({ servico }) {
  const foto = imagemPadraoServico(servico.nome);
  const [fotoFalhou, setFotoFalhou] = useState(false);
  const logo = getMediaUrl(servico.loja_imagem);
  const descricao = servico.descricao ? textoSemMarkdown(servico.descricao) : "";

  return (
    <article className="relative flex min-h-[176px] overflow-hidden rounded-[22px] bg-gradient-to-r from-pc-verde-100 via-pc-verde-100 to-[#d5ead0] shadow-pc-card">
      <span className="absolute left-3 top-3 z-10 rounded-pc-pill bg-white/90 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-pc-texto-suave">
        Patrocinado
      </span>
      <FavoriteButton tipo="servico" referenciaId={servico.id} className="absolute right-3 top-3 z-10" />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col p-4 pt-10 sm:p-5 sm:pt-11">
        <div className="flex items-start gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-pc-verde-700 text-white">
            {logo ? <img src={logo} alt="" className="h-full w-full bg-white object-contain p-0.5" /> : <PawPrint size={18} aria-hidden="true" />}
          </span>
          <h3 className="line-clamp-2 text-lg font-bold leading-tight text-pc-verde-900 sm:text-xl">{servico.nome}</h3>
        </div>
        {descricao && <p className="mt-1.5 line-clamp-2 text-sm text-pc-texto">{descricao}</p>}
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-pc-texto-suave sm:text-sm">
          {servico.duracao_min > 0 && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Clock size={14} aria-hidden="true" /> {servico.duracao_min} min
            </span>
          )}
          {servico.loja_nome && <span className="truncate">{servico.loja_nome}</span>}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
          <span className="font-bold text-pc-verde-900">{formatarMoeda(servico.preco)}</span>
          <Link
            to={`/agendar/${servico.loja_id}/${servico.id}`}
            className="inline-flex min-h-[40px] items-center rounded-pc-pill bg-pc-verde-900 px-5 text-sm font-semibold text-white hover:bg-pc-verde-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40"
          >
            Agendar
            <span className="sr-only"> {servico.nome}</span>
          </Link>
        </div>
      </div>

      {foto && !fotoFalhou && (
        <ImagemSite
          celular={foto.celular}
          desktop={foto.desktop}
          larguras={[720, 1200]}
          sizes="(min-width: 768px) 40vw, 45vw"
          alt={foto.alt}
          aoFalhar={() => setFotoFalhou(true)}
          className={`w-[42%] shrink-0 object-cover sm:w-[45%] ${foto.foco} [mask-image:linear-gradient(to_right,transparent,black_28%)]`}
        />
      )}
    </article>
  );
}
