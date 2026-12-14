import { ChevronRight, CircleAlert } from "lucide-react";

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

/** Na página da loja (como no mockup): a loja aparece, mas ainda não vende nem agenda pelo site. */
export function FaixaLojaSemPagamento({ className = "" }) {
  return (
    <div role="status" className={`flex items-center gap-3 rounded-pc-card border border-amber-200 bg-amber-50 p-4 text-amber-950 ${className}`}>
      <CircleAlert size={26} aria-hidden="true" className="shrink-0 text-amber-500" />
      <p className="min-w-0 flex-1 text-sm">
        <strong className="block text-base font-bold">Compras temporariamente indisponíveis</strong>
        Esta loja ainda não ativou os pedidos online. Você pode explorar o catálogo.
      </p>
      <ChevronRight size={22} aria-hidden="true" className="shrink-0" />
    </div>
  );
}
