import { useState } from "react";
import { Link } from "react-router-dom";
import { Clock, PawPrint } from "lucide-react";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { ImagemSite } from "@/components/ui/ImagemSite";
import { textoSemMarkdown } from "@/utils/formatadores";
import { imagemPadraoServico } from "@/utils/servicos";

/**
 * Banner do serviço impulsionado (pago pela loja), como no mockup: patinha, nome, descrição,
 * "duração • loja" e a foto à direita com o "Agendar" sobre ela. Sempre com o selo
 * "Patrocinado", para o cliente saber que é anúncio.
 */
export function BannerPatrocinado({ servico }) {
  const foto = imagemPadraoServico(servico.nome);
  const [fotoFalhou, setFotoFalhou] = useState(false);
  const descricao = servico.descricao ? textoSemMarkdown(servico.descricao) : "";
  const detalhes = [servico.duracao_min > 0 ? `${servico.duracao_min} min` : null, servico.loja_nome].filter(Boolean).join(" • ");
  const comFoto = foto && !fotoFalhou;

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
          <h3 className="line-clamp-2 text-xl font-bold leading-tight text-pc-verde-900">{servico.nome}</h3>
        </div>
        {descricao && <p className="line-clamp-2 text-sm text-pc-texto">{descricao}</p>}
        {detalhes && (
          <p className="flex items-center gap-1 text-xs text-pc-texto-suave sm:text-sm">
            <Clock size={14} aria-hidden="true" className="shrink-0" />
            <span className="truncate">{detalhes}</span>
          </p>
        )}
        {/* Sem foto, o "Agendar" fica aqui, embaixo do texto. */}
        {!comFoto && <BotaoAgendar servico={servico} className="mt-2 self-start" />}
      </div>

      {comFoto && (
        <div className="relative w-[44%] shrink-0">
          <ImagemSite
            celular={foto.celular}
            desktop={foto.desktop}
            larguras={[720, 1200]}
            sizes="(min-width: 768px) 40vw, 45vw"
            alt={foto.alt}
            aoFalhar={() => setFotoFalhou(true)}
            className={`absolute inset-0 h-full w-full object-cover ${foto.foco} [mask-image:linear-gradient(to_right,transparent,black_25%)]`}
          />
          <BotaoAgendar servico={servico} className="absolute bottom-3 right-3" />
        </div>
      )}

      <FavoriteButton tipo="servico" referenciaId={servico.id} pequeno className="absolute right-3 top-3 z-10" />
    </article>
  );
}

function BotaoAgendar({ servico, className = "" }) {
  return (
    <Link
      to={`/agendar/${servico.loja_id}/${servico.id}`}
      className={`inline-flex min-h-[40px] items-center rounded-pc-pill bg-pc-verde-900 px-5 text-sm font-semibold text-white shadow-md hover:bg-pc-verde-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40 ${className}`}
    >
      Agendar
      <span className="sr-only"> {servico.nome}</span>
    </Link>
  );
}
