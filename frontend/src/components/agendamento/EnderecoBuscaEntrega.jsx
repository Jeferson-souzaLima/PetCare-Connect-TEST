import { MapPin } from "lucide-react";

import { LocalDoFrete } from "../entrega/LocalDoFrete";
import EnderecoLinhas from "../endereco/EnderecoLinhas";

/**
 * Busca e entrega do pet: um valor só (buscar e devolver), calculado para o local de LocalDoFrete.
 * O endereço da conta, quando existe, é o que a loja recebe para buscar o pet.
 */
export default function EnderecoBuscaEntrega({ carregandoPerfil, possuiEnderecoPerfil, endereco, frete }) {
  return (
    <div className="mt-4 rounded-2xl border border-gray-200 bg-gray-50 p-4">
      <div className="flex items-start gap-3">
        <MapPin className="w-5 h-5 mt-0.5 text-[#0E5617] shrink-0" aria-hidden="true" />

        <div className="min-w-0">
          <p className="font-semibold text-gray-800">Busca e entrega do pet</p>
          <p className="text-sm text-gray-600 mt-1">
            É um valor só: a loja busca seu pet e o devolve no mesmo endereço depois do atendimento.
          </p>
        </div>
      </div>

      {!carregandoPerfil && possuiEnderecoPerfil && (
        <div className="mt-4 rounded-xl bg-white border border-gray-200 p-4">
          <p className="text-sm font-semibold text-gray-800">Endereço da sua conta</p>
          <EnderecoLinhas endereco={endereco} />
        </div>
      )}

      <LocalDoFrete frete={frete} descricao="a busca e entrega" />
    </div>
  );
}
