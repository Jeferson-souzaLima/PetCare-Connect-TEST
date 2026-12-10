import { Clock } from "lucide-react";
import { MolduraPatrocinado } from "@/components/cards/MolduraPatrocinado";
import { FotoServico } from "./FotoServico";

/** Banner do serviço impulsionado (pago pela loja): "duração • loja" e a foto do serviço (ou a logo da loja) com o "Agendar". */
export function BannerPatrocinado({ servico }) {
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
        <FotoServico
          servico={servico}
          className="absolute inset-0 !bg-transparent"
          classeFoto="[mask-image:linear-gradient(to_right,transparent,black_25%)]"
        />
      }
    />
  );
}
