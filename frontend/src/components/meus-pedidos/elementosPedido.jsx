import { useState } from "react";
import { Check, CircleCheck } from "lucide-react";
import { getMediaUrl } from "@/services/mediaUrl";
import { STATUS_PEDIDO } from "@/utils/statusPedido";

const IMAGEM_SACOLA = "/midia/site/pedidos/sacola.webp";

/** Foto de produto com a sacola no lugar quando não há foto ou ela não carrega. */
export function FotoPedido({ caminho, className }) {
  const [falhou, setFalhou] = useState(false);
  const src = !falhou && getMediaUrl(caminho);
  return <img src={src || IMAGEM_SACOLA} alt="" loading="lazy" onError={() => setFalhou(true)} className={className} />;
}

/** Faixa do topo das páginas de pedidos. */
export function AvisoPedidos() {
  return (
    <p className="flex items-center gap-3 rounded-2xl bg-pc-verde-100 px-4 py-3 text-sm text-pc-texto shadow-pc-card">
      <CircleCheck size={28} aria-hidden="true" className="shrink-0 fill-pc-verde-700 text-white" />
      Acompanhe o status das suas compras.
    </p>
  );
}

/**
 * Selo do status do pedido. "Entregue" fica no verde da marca (com ✓ na página de detalhes);
 * os demais mantêm as cores de STATUS_PEDIDO. Textos longos quebram em duas linhas.
 */
export function SeloStatusPedido({ status, comIcone = false }) {
  const entregue = status === "entregue";
  const cores = entregue ? "bg-pc-verde-100 text-pc-verde-700" : STATUS_PEDIDO[status]?.classes || "bg-gray-100 text-gray-700";
  return (
    <span className={`inline-flex max-w-[9.5rem] items-center gap-1.5 rounded-2xl px-3 py-1 text-center text-sm font-semibold leading-tight ${cores}`}>
      {comIcone && entregue && <Check size={16} strokeWidth={3} aria-hidden="true" className="shrink-0" />}
      {STATUS_PEDIDO[status]?.label || status}
    </span>
  );
}
