import { Check, PawPrint, Plus } from "lucide-react";

import CabecalhoSecao from "../ui/CabecalhoSecao";
import { getMediaUrl } from "@/services/mediaUrl";
import { imagemPadraoPet } from "@/utils/pets";

const CARTAO =
  "relative flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5617] focus-visible:ring-offset-1";

/** Escolha do pet em cartões (foto e nome), com o cartão para cadastrar outro pet. */
export default function SeletorPet({ pets, petSelecionado, setPetSelecionado, onCadastrarPet }) {
  return (
    <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <CabecalhoSecao icon={PawPrint} titulo="Qual é o pet?" descricao="Toque no pet que vai ser atendido." className="mb-4" />

      {pets.length === 0 && <p className="mb-3 text-sm text-gray-600">Você ainda não tem pets cadastrados. Cadastre o primeiro para continuar.</p>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {pets.map((pet) => {
          const marcado = String(pet.id) === String(petSelecionado);
          return (
            <button
              key={pet.id}
              type="button"
              aria-pressed={marcado}
              onClick={() => setPetSelecionado(pet.id)}
              className={`${CARTAO} ${marcado ? "border-[#0E5617] bg-green-50 shadow-sm" : "border-gray-200 bg-white hover:border-green-400"}`}
            >
              {marcado && (
                <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#0E5617] text-white">
                  <Check className="h-4 w-4" aria-hidden="true" />
                </span>
              )}
              <img
                src={getMediaUrl(pet.imagem, imagemPadraoPet(pet.especie))}
                alt=""
                className="h-16 w-16 rounded-full border border-gray-100 bg-white object-cover"
              />
              <span className="line-clamp-1 font-semibold text-gray-800">{pet.nome}</span>
              {pet.especie && <span className="-mt-2 text-xs text-gray-500">{pet.especie}</span>}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onCadastrarPet}
          className={`${CARTAO} border-dashed border-gray-300 bg-gray-50 text-[#0E5617] hover:border-green-400 hover:bg-green-50`}
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white">
            <Plus className="h-7 w-7" aria-hidden="true" />
          </span>
          <span className="font-semibold">Cadastrar pet</span>
        </button>
      </div>
    </section>
  );
}
