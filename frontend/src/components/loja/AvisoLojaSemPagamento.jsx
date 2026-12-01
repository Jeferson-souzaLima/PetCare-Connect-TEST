import { CircleAlert } from "lucide-react";

/**
 * Loja que ainda não conectou o Mercado Pago: o cliente vê os itens, mas não
 * consegue comprar nem agendar (o backend também recusa).
 */
export function AvisoLojaSemPagamento({ className = "" }) {
  return (
    <div role="status" className={`flex items-start gap-3 rounded-pc-card border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 ${className}`}>
      <CircleAlert size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-amber-600" />
      <p>
        <strong className="font-semibold">Esta loja ainda não recebe pedidos online.</strong> Você pode conhecer os produtos e
        serviços, mas a compra e o agendamento pelo site ficam disponíveis quando a loja ativar os pagamentos.
      </p>
    </div>
  );
}

/** Botão no lugar de "Adicionar" ou "Agendar" enquanto a loja não recebe online. */
export function BotaoIndisponivelOnline() {
  return (
    <button
      type="button"
      disabled
      className="w-full cursor-not-allowed rounded-xl bg-gray-100 py-3 text-sm font-semibold text-gray-500"
    >
      Indisponível online
    </button>
  );
}
