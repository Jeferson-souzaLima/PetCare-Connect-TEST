import { Check, MapPin, Pencil } from "lucide-react";

import CabecalhoSecao from "../ui/CabecalhoSecao";
import EnderecoLinhas from "../endereco/EnderecoLinhas";
import { DistanciaDoFrete } from "../entrega/DistanciaDoFrete";
import FormularioEnderecoEntrega from "./FormularioEnderecoEntrega";

/**
 * Endereço da entrega (carrinho) ou da busca e entrega (agendamento): mostra o endereço em uso
 * ou o formulário, e a distância que define o valor.
 * endereco: resultado de useEnderecoEntrega; frete: resultado de useFreteEntrega.
 */
export default function EnderecoEntrega({
  endereco,
  frete,
  titulo = "Endereço de entrega",
  descricao = "Para onde devemos enviar seu pedido?",
  className = "mt-8 shadow-sm",
}) {
  const { escolhido, aviso } = endereco;

  return (
    <section className={`bg-white rounded-2xl border border-gray-200 p-5 ${className}`}>
      <div className="flex items-start justify-between gap-4">
        <CabecalhoSecao icon={MapPin} titulo={titulo} descricao={descricao} />

        {escolhido && (
          <button
            type="button"
            onClick={endereco.alterar}
            className="shrink-0 flex items-center gap-1.5 text-sm font-semibold text-[#0E5617] hover:underline"
          >
            <Pencil className="w-4 h-4" />
            Alterar
          </button>
        )}
      </div>

      {escolhido ? (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-green-200 bg-green-50 p-4">
          <div className="mt-0.5 w-8 h-8 shrink-0 rounded-full bg-white flex items-center justify-center">
            <Check className="w-4 h-4 text-[#0E5617]" />
          </div>
          <div className="min-w-0">
            <EnderecoLinhas endereco={escolhido} />
          </div>
        </div>
      ) : (
        <FormularioEnderecoEntrega endereco={endereco} />
      )}

      {aviso && <p role="status" className="mt-3 text-sm text-amber-800">{aviso}</p>}

      <DistanciaDoFrete frete={frete} />
    </section>
  );
}
