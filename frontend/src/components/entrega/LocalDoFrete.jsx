import { useState } from "react";
import { AlertCircle, MapPin } from "lucide-react";
import { PainelLocalizacao } from "@/components/localizacao/PainelLocalizacao";
import { useAuth } from "@/hooks/useAuth";

/**
 * De onde sai o cálculo do frete, com "Alterar" (o mesmo painel do "Definir local" do app).
 * Sem local definido, pede para definir; com erro da API (fora do raio, por exemplo), mostra o motivo.
 */
export function LocalDoFrete({ frete, descricao = "o frete" }) {
  const { usuario } = useAuth();
  const [painelAberto, setPainelAberto] = useState(false);
  const { local, estado, mensagem, distanciaKm } = frete;

  return (
    <div className="mt-4 rounded-2xl border border-gray-200 bg-gray-50 p-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0E5617]" aria-hidden="true" />
          {local ? (
            <p className="min-w-0 text-gray-700">
              Calculamos {descricao} para: <span className="font-semibold text-gray-900">{local.rotulo}</span>
              {estado === "ok" && distanciaKm != null && (
                <span className="text-gray-500"> · {distanciaKm.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km da loja</span>
              )}
            </p>
          ) : (
            <p className="text-gray-700">Defina onde será a entrega para calcularmos {descricao}.</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setPainelAberto(true)}
          className="shrink-0 font-semibold text-[#0E5617] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5617]"
        >
          {local ? "Alterar" : "Definir local"}
        </button>
      </div>

      {local?.origem === "busca" && (
        <p className="mt-2 text-xs text-gray-500">
          Para um valor mais exato, use sua localização atual ou o CEP do endereço de entrega.
        </p>
      )}

      {estado === "erro" && (
        <p role="alert" className="mt-2 flex items-start gap-2 text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {mensagem}
        </p>
      )}

      {painelAberto && <PainelLocalizacao usuario={usuario} aoFechar={() => setPainelAberto(false)} />}
    </div>
  );
}
