import { useState } from "react";
import { Clock } from "lucide-react";
import { MolduraPatrocinado } from "@/components/cards/MolduraPatrocinado";
import { ImagemSite } from "@/components/ui/ImagemSite";
import { imagemPadraoServico } from "@/utils/servicos";

/** Banner do serviço impulsionado (pago pela loja): "duração • loja" e a foto do tipo do serviço com o "Agendar". */
export function BannerPatrocinado({ servico }) {
  const foto = imagemPadraoServico(servico.nome);
  const [fotoFalhou, setFotoFalhou] = useState(false);
  const detalhes = [servico.duracao_min > 0 ? `${servico.duracao_min} min` : null, servico.loja_nome].filter(Boolean).join(" • ");

  return (
    <MolduraPatrocinado
      tipo="servico"
      item={servico}
      acao={{ rotulo: "Agendar", destino: `/agendar/${servico.loja_id}/${servico.id}` }}
      detalhes={
        detalhes && (
          <p className="flex items-center gap-1 text-xs text-pc-texto-suave sm:text-sm">
            <Clock size={14} aria-hidden="true" className="shrink-0" />
            <span className="truncate">{detalhes}</span>
          </p>
        )
      }
      foto={
        foto && !fotoFalhou ? (
          <ImagemSite
            celular={foto.celular}
            desktop={foto.desktop}
            larguras={[720, 1200]}
            sizes="(min-width: 768px) 40vw, 45vw"
            alt={foto.alt}
            aoFalhar={() => setFotoFalhou(true)}
            className={`absolute inset-0 h-full w-full object-cover ${foto.foco} [mask-image:linear-gradient(to_right,transparent,black_25%)]`}
          />
        ) : null
      }
    />
  );
}
