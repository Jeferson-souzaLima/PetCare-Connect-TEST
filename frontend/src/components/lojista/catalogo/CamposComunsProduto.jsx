import { ChevronDown } from "lucide-react";
import { CAMPO, ROTULO } from "@/components/lojista/estilosFormulario";

/** Marca e conteúdo da embalagem (obrigatórios) no cadastro do produto. */
export function CamposMarcaConteudo({ form, unidades, aoMudar }) {
  return (
    <>
      <label className={ROTULO}>
        Marca
        <input
          type="text"
          placeholder="Ex.: Golden"
          maxLength={80}
          value={form.marca ?? ""}
          onChange={(e) => aoMudar({ marca: e.target.value })}
          className={CAMPO}
          required
        />
      </label>

      <fieldset>
        <legend className={ROTULO}>Conteúdo da embalagem</legend>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
          <input
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            placeholder="15"
            aria-label="Quantidade do conteúdo"
            value={form.conteudo_valor ?? ""}
            onChange={(e) => aoMudar({ conteudo_valor: e.target.value })}
            className={CAMPO}
            required
          />
          <select
            aria-label="Unidade do conteúdo"
            value={form.conteudo_unidade ?? ""}
            onChange={(e) => aoMudar({ conteudo_unidade: e.target.value })}
            className={CAMPO}
            required
            disabled={!unidades}
          >
            <option value="">Unidade</option>
            {unidades?.map((unidade) => (
              <option key={unidade.id} value={unidade.id}>
                {unidade.rotulo}
              </option>
            ))}
          </select>
        </div>
      </fieldset>
    </>
  );
}

const MEDIDAS = [
  ["altura_cm", "Altura"],
  ["largura_cm", "Largura"],
  ["comprimento_cm", "Comprimento"],
];

/** SKU, código de barras, peso e medidas da embalagem (opcionais), num bloco que abre e fecha. */
export function CamposEmbalagem({ form, aoMudar }) {
  return (
    <details className="group rounded-xl border border-gray-200 p-3">
      <summary className="flex min-h-[32px] cursor-pointer list-none items-center justify-between text-sm font-semibold text-green-900 [&::-webkit-details-marker]:hidden">
        Códigos e embalagem (opcional)
        <ChevronDown className="h-4 w-4 transition group-open:rotate-180" aria-hidden="true" />
      </summary>

      <div className="mt-3 space-y-3">
        <label className={ROTULO}>
          Código interno (SKU)
          <input
            type="text"
            maxLength={40}
            placeholder="O código que sua loja usa (ex.: RAC-015)"
            value={form.sku ?? ""}
            onChange={(e) => aoMudar({ sku: e.target.value.replace(/\s/g, "") })}
            className={CAMPO}
          />
        </label>

        <label className={ROTULO}>
          Código de barras (EAN)
          <input
            type="text"
            inputMode="numeric"
            maxLength={14}
            placeholder="Os números abaixo das barras"
            value={form.codigo_barras ?? ""}
            onChange={(e) => aoMudar({ codigo_barras: e.target.value.replace(/\D/g, "") })}
            className={CAMPO}
          />
        </label>

        <label className={ROTULO}>
          Peso com embalagem (kg)
          <input
            type="number"
            min="0.001"
            step="0.001"
            inputMode="decimal"
            placeholder="Ex.: 15,2"
            value={form.peso_kg ?? ""}
            onChange={(e) => aoMudar({ peso_kg: e.target.value })}
            className={CAMPO}
          />
        </label>

        <fieldset>
          <legend className={ROTULO}>Medidas com embalagem (cm)</legend>
          <div className="grid grid-cols-3 gap-2">
            {MEDIDAS.map(([campo, rotulo]) => (
              <label key={campo} className="block text-xs font-semibold text-gray-600">
                {rotulo}
                <input
                  type="number"
                  min="0.1"
                  max="500"
                  step="0.1"
                  inputMode="decimal"
                  value={form[campo] ?? ""}
                  onChange={(e) => aoMudar({ [campo]: e.target.value })}
                  className={CAMPO}
                />
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </details>
  );
}
