import { Pencil } from "lucide-react";

/** Uma parte da revisão (ex.: "Entrega") com o botão que volta para a etapa onde ela é alterada. */
export function BlocoRevisao({ titulo, aoAlterar, children }) {
  return (
    <div className="border-t border-gray-100 py-4 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-sm font-bold uppercase tracking-wide text-gray-500">{titulo}</h3>
        <button
          type="button"
          onClick={aoAlterar}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-[#0E5617] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5617]"
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
          Alterar<span className="sr-only"> {titulo.toLowerCase()}</span>
        </button>
      </div>
      <div className="mt-1">{children}</div>
    </div>
  );
}
