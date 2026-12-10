import { CreditCard } from "lucide-react";

/** Fim do card da revisão: erro, "Confirmar e pagar" e, embaixo do botão, o aviso do Mercado Pago. */
export default function ConfirmarAgendamento({ processandoAgendamento, habilitado, erro, onConfirmar }) {
  return (
    <div className="mt-4">
      {erro && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {erro}
        </p>
      )}

      <button
        type="button"
        onClick={onConfirmar}
        disabled={!habilitado}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0E5617] px-5 py-4 font-bold text-white shadow-md transition hover:bg-[#0b4612] hover:shadow-lg active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {processandoAgendamento ? (
          "Preparando pagamento..."
        ) : (
          <>
            Confirmar e pagar
            <CreditCard className="h-5 w-5" aria-hidden="true" />
          </>
        )}
      </button>

      <p className="mt-3 text-center text-xs text-gray-500">
        Você escolherá <strong>Pix ou cartão</strong> com segurança no Checkout do Mercado Pago.
      </p>
    </div>
  );
}
