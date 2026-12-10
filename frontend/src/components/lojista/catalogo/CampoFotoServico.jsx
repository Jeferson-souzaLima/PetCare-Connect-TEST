import { useEffect, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { FotoServico } from "@/components/servicos/FotoServico";
import { ROTULO } from "@/components/lojista/estilosFormulario";

/**
 * Foto do serviço no formulário do lojista (opcional). Mostra a escolhida, a atual ou, sem foto,
 * a logo da loja (é o que o cliente vê). A foto escolhida é enviada ao salvar; "Remover foto"
 * tira a atual na hora (aoRemover).
 */
export function CampoFotoServico({ servico, logo, arquivo, aoEscolher, aoRemover, removendo }) {
  const [previa, setPrevia] = useState("");

  useEffect(() => {
    if (!arquivo) {
      setPrevia("");
      return undefined;
    }
    const url = URL.createObjectURL(arquivo);
    setPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);

  const temFoto = Boolean(servico?.imagem);

  return (
    <div>
      <span className={ROTULO}>Foto do serviço (opcional)</span>
      <div className="mt-2 flex items-center gap-4">
        {previa ? (
          <img src={previa} alt="" className="h-24 w-24 shrink-0 rounded-xl object-cover" />
        ) : (
          <FotoServico
            key={servico?.imagem ?? "logo"}
            servico={{ imagem: servico?.imagem, loja_imagem: logo }}
            className="h-24 w-24 shrink-0 rounded-xl border border-gray-200"
          />
        )}
        <div className="min-w-0 space-y-2 text-sm">
          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 font-semibold text-gray-700 hover:bg-gray-50 focus-within:ring-2 focus-within:ring-green-700">
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            {temFoto || arquivo ? "Trocar foto" : "Escolher foto"}
            <input type="file" accept="image/*" className="sr-only" onChange={(evento) => aoEscolher(evento.target.files?.[0] || null)} />
          </label>
          {temFoto && !arquivo && (
            <button
              type="button"
              onClick={aoRemover}
              disabled={removendo}
              className="flex min-h-[40px] items-center gap-2 rounded-xl px-3 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {removendo ? "Removendo..." : "Remover foto"}
            </button>
          )}
          <p className="text-xs text-gray-500">
            {arquivo ? "A foto será enviada ao salvar." : temFoto ? "É a foto que os clientes veem." : "Sem foto, os clientes veem a logo da loja."}
          </p>
        </div>
      </div>
    </div>
  );
}
