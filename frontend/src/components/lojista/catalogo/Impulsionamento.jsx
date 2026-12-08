import { useSearchParams } from "react-router-dom";
import { Megaphone } from "lucide-react";
import { formatarData } from "@/utils/formatadores";

const RETORNO_PAGAMENTO = {
  sucesso: { classe: "bg-pc-verde-100 text-pc-verde-900", texto: "Pagamento recebido! O destaque começa assim que o Mercado Pago confirmar, normalmente em instantes." },
  pendente: { classe: "bg-amber-50 text-amber-900", texto: "Pagamento em análise. O destaque começa quando o Mercado Pago aprovar." },
  falha: { classe: "bg-red-50 text-red-800", texto: "O pagamento não foi concluído. Você pode tentar de novo em Impulsionar, na engrenagem do item." },
};

/** Aviso na volta do Mercado Pago depois de pagar o impulsionamento (?pagamento=sucesso|pendente|falha). */
export function RetornoImpulsionamento() {
  const [parametros, setParametros] = useSearchParams();
  const retorno = RETORNO_PAGAMENTO[parametros.get("pagamento")];
  if (!retorno) return null;
  return (
    <p role="status" className={`flex items-start justify-between gap-3 rounded-xl p-3 text-sm ${retorno.classe}`}>
      {retorno.texto}
      <button type="button" onClick={() => setParametros({}, { replace: true })} className="shrink-0 font-semibold underline">
        Ok
      </button>
    </p>
  );
}

/** Selo do item impulsionado agora (ou já comprado para começar depois). */
export function SeloImpulsionado({ ate }) {
  if (!ate) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-pc-pill bg-pc-lima px-2.5 py-0.5 text-xs font-semibold text-pc-verde-900">
      <Megaphone size={12} aria-hidden="true" /> Impulsionado até {formatarData(ate)}
    </span>
  );
}
