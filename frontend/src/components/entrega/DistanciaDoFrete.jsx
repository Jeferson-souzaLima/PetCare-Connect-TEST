import { AlertCircle, LocateFixed, Route } from "lucide-react";

const LINK = "underline hover:text-gray-700";

/** Crédito exigido pelo OpenStreetMap e pelo servidor de rotas (OSRM). */
function CreditoDoMapa() {
  return (
    <p className="mt-2 text-xs text-gray-500">
      Rota por <a href="https://project-osrm.org" target="_blank" rel="noreferrer" className={LINK}>OSRM</a>, mapa ©{" "}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className={LINK}>colaboradores do OpenStreetMap</a> ·{" "}
      <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer" className={LINK}>Corrigir o mapa</a>
    </p>
  );
}

function textoDaDistancia({ estado, distanciaKm, estimada, precisao }) {
  if (estado === "calculando") return "Calculando o caminho da loja até o endereço...";
  if (estado === "sem_endereco") return "Preencha o endereço e toque em “Usar este endereço” para calcular o valor.";
  const km = distanciaKm?.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return estimada ? `Cerca de ${km} km da loja (distância estimada)` : `${km} km de carro, da loja até o ${precisao === "bairro" ? "bairro" : "endereço"}`;
}

/**
 * Distância usada no valor da entrega. Quando o mapa não acha a rua, oferece a localização atual
 * do aparelho; com outro erro da API (longe demais, por exemplo), mostra o motivo.
 * frete: resultado de useFreteEntrega.
 */
export function DistanciaDoFrete({ frete }) {
  const { estado, mensagem, precisao, estimada, buscandoPonto, erroPonto } = frete;
  if (estado === "inativo") return null;
  const comErro = estado === "erro" || estado === "nao_localizado";
  const peloBairro = estado === "ok" && precisao === "bairro";

  return (
    <div className="mt-4 rounded-2xl border border-gray-200 bg-gray-50 p-4 text-sm" aria-live="polite">
      {comErro ? (
        <p role="alert" className="flex items-start gap-2 text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {mensagem}
        </p>
      ) : (
        <p className="flex items-start gap-2 text-gray-700">
          <Route className="mt-0.5 h-4 w-4 shrink-0 text-[#0E5617]" aria-hidden="true" />
          {textoDaDistancia(frete)}
        </p>
      )}

      {peloBairro && (
        <p className="mt-2 text-gray-600">
          Não achamos a rua no mapa, então calculamos pelo bairro. Se você estiver no endereço, use sua localização para um valor mais exato.
        </p>
      )}

      {(peloBairro || estado === "nao_localizado") && (
        <button
          type="button"
          onClick={frete.usarLocalizacaoAtual}
          disabled={buscandoPonto}
          className="mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#0E5617] bg-white px-4 font-semibold text-[#0E5617] hover:bg-green-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5617] disabled:opacity-60"
        >
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
          {buscandoPonto ? "Localizando..." : "Usar localização atual"}
        </button>
      )}
      {erroPonto && <p role="alert" className="mt-2 text-red-700">{erroPonto}</p>}

      {estado === "ok" && !estimada && <CreditoDoMapa />}
    </div>
  );
}
