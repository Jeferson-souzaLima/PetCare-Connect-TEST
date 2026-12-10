import { ArrowLeft, ArrowRight } from "lucide-react";

/** Fim de cada etapa: o que falta (aviso), "Voltar" e "Continuar" para a próxima etapa. */
export function NavegacaoEtapas({ etapas, atual, aviso, aoContinuar, aoVoltar }) {
  return (
    <div className="mt-6">
      {aviso && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {aviso}
        </p>
      )}

      <div className="flex items-center gap-3">
        {atual > 0 && (
          <button
            type="button"
            onClick={aoVoltar}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 font-semibold text-gray-700 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5617]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar
          </button>
        )}
        <button
          type="button"
          onClick={aoContinuar}
          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0E5617] px-5 font-bold text-white shadow-md hover:bg-[#0b4612] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0E5617]/40"
        >
          <span>
            Continuar<span className="hidden sm:inline">: {etapas[atual + 1]}</span>
          </span>
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
