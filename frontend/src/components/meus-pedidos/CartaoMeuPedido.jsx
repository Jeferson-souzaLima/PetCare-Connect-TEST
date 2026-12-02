import { Link } from "react-router-dom";
import { CalendarDays, ChevronDown } from "lucide-react";
import { formatarData, formatarMoeda } from "@/utils/formatadores";
import { fotoDoPedido } from "@/utils/fotoDoPedido";
import { FotoPedido, SeloStatusPedido } from "./elementosPedido";

/** Pedido na lista de "Meus pedidos": loja, data, status, total e link para os detalhes. */
export function CartaoMeuPedido({ pedido }) {
  return (
    <article className="rounded-[22px] bg-white p-4 shadow-pc-card">
      <div className="flex items-start gap-3">
        <FotoPedido caminho={fotoDoPedido(pedido)} className="h-24 w-24 shrink-0 rounded-xl object-contain" />
        <div className="min-w-0 flex-1 pt-2">
          <div className="flex items-start justify-between gap-2">
            <h2 className="whitespace-nowrap text-lg font-bold text-pc-texto">Pedido #{pedido.id}</h2>
            <SeloStatusPedido status={pedido.status} />
          </div>
          <p className="mt-0.5 truncate text-pc-texto-suave">{pedido.nome_loja}</p>
          <p className="mt-1 flex items-center gap-2 text-sm text-pc-texto-suave">
            <CalendarDays size={18} aria-hidden="true" className="shrink-0" />
            Realizado em {formatarData(pedido.data_pedido)}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-gray-100 px-2 pt-3">
        <p className="flex items-baseline gap-4 text-pc-texto">
          Total <strong className="text-2xl text-pc-verde-700">{formatarMoeda(pedido.total)}</strong>
        </p>
        <Link
          to={`/meus-pedidos/${pedido.id}`}
          aria-label={`Ver detalhes do pedido ${pedido.id}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-pc-verde-700 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40"
        >
          Ver detalhes <ChevronDown size={20} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
