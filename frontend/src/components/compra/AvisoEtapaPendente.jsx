import { AlertTriangle } from "lucide-react";

/** Na revisão: uma etapa já feita voltou a ter pendência (ex.: o valor da entrega mudou). O pagamento fica travado. */
export function AvisoEtapaPendente({ etapa, mensagem, aoIr }) {
  return (
    <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="flex-1">
        {mensagem}{" "}
        <button type="button" onClick={aoIr} className="font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700">
          Revisar {etapa}
        </button>
      </p>
    </div>
  );
}
