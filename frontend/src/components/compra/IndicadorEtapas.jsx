import { forwardRef } from "react";
import { Check } from "lucide-react";

/**
 * Etapas da compra no topo: as já feitas voltam com um toque; as próximas só com "Continuar".
 * No celular, só a etapa atual mostra o nome. ref: recebe o foco quando a etapa muda (useEtapas).
 */
export const IndicadorEtapas = forwardRef(function IndicadorEtapas({ etapas, atual, aoIr }, ref) {
  return (
    <nav ref={ref} tabIndex={-1} aria-label={`Etapa ${atual + 1} de ${etapas.length}: ${etapas[atual]}`} className="mb-6 scroll-mt-24 focus:outline-none">
      <ol className="flex items-center gap-1.5 sm:gap-2">
        {etapas.map((nome, indice) => {
          const feita = indice < atual;
          const ativa = indice === atual;
          const marcador = (
            <>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  feita ? "bg-[#0E5617] text-white" : ativa ? "border-2 border-[#0E5617] bg-white text-[#0E5617]" : "border border-gray-300 bg-white text-gray-400"
                }`}
              >
                {feita ? <Check className="h-4 w-4" aria-hidden="true" /> : indice + 1}
              </span>
              <span className={`text-sm font-semibold ${ativa ? "text-gray-900" : "sr-only sm:not-sr-only"} ${feita ? "text-[#0E5617]" : "text-gray-500"}`}>
                {nome}
              </span>
            </>
          );

          return (
            <li key={nome} className={`flex items-center gap-1.5 sm:gap-2 ${ativa ? "min-w-0" : "shrink-0"}`} aria-current={ativa ? "step" : undefined}>
              {feita ? (
                <button
                  type="button"
                  onClick={() => aoIr(indice)}
                  className="flex min-h-[44px] items-center gap-2 rounded-full pr-1 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5617]"
                >
                  {marcador}
                  <span className="sr-only">(voltar para esta etapa)</span>
                </button>
              ) : (
                <span className="flex min-h-[44px] min-w-0 items-center gap-2">{marcador}</span>
              )}
              {indice < etapas.length - 1 && <span aria-hidden="true" className={`h-0.5 w-4 shrink-0 sm:w-8 ${feita ? "bg-[#0E5617]" : "bg-gray-300"}`} />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
});
