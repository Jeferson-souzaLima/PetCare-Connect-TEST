import { CAMPO, ROTULO } from "@/components/lojista/estilosFormulario";

const Obrigatorio = () => (
  <span className="text-red-700" aria-hidden="true">
    {" "}*
  </span>
);

/** Várias opções (espécies, portes, fases de vida) como botões que marcam e desmarcam. */
function CampoMultipla({ campo, valor, aoMudar }) {
  const marcadas = Array.isArray(valor) ? valor : [];
  const alternar = (opcao) => aoMudar(marcadas.includes(opcao) ? marcadas.filter((o) => o !== opcao) : [...marcadas, opcao]);

  return (
    <fieldset>
      <legend className={ROTULO}>
        {campo.rotulo}
        {campo.obrigatorio && <Obrigatorio />}
      </legend>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {campo.opcoes.map((opcao) => {
          const marcada = marcadas.includes(opcao);
          return (
            <label
              key={opcao}
              className={`inline-flex min-h-[36px] cursor-pointer select-none items-center rounded-full border px-3 text-sm font-medium transition focus-within:ring-2 focus-within:ring-green-200 ${
                marcada ? "border-green-900 bg-green-900 text-white" : "border-gray-300 bg-white text-gray-700 hover:border-green-700"
              }`}
            >
              <input type="checkbox" className="sr-only" checked={marcada} onChange={() => alternar(opcao)} />
              {opcao}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Níveis de garantia: um número por item, como no rótulo da embalagem. */
function CampoNiveis({ campo, valor, aoMudar }) {
  const niveis = valor && typeof valor === "object" ? valor : {};
  return (
    <fieldset>
      <legend className={ROTULO}>{campo.rotulo}</legend>
      <p className="text-xs text-gray-500">Copie do rótulo os que existirem; os outros podem ficar em branco.</p>
      <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-2">
        {campo.itens.map((item) => (
          <label key={item.id} className="block text-xs font-semibold text-gray-600">
            {item.rotulo}
            <input
              type="number"
              min="0"
              max="1000"
              step="0.01"
              inputMode="decimal"
              value={niveis[item.id] ?? ""}
              onChange={(e) => aoMudar({ ...niveis, [item.id]: e.target.value })}
              className={CAMPO}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Campo({ campo, valor, aoMudar }) {
  switch (campo.tipo) {
    case "multipla":
      return <CampoMultipla campo={campo} valor={valor} aoMudar={aoMudar} />;
    case "niveis":
      return <CampoNiveis campo={campo} valor={valor} aoMudar={aoMudar} />;
    case "opcao":
      return (
        <label className={ROTULO}>
          {campo.rotulo}
          <select value={valor ?? ""} onChange={(e) => aoMudar(e.target.value)} className={CAMPO}>
            <option value="">Não informar</option>
            {campo.opcoes.map((opcao) => (
              <option key={opcao} value={opcao}>
                {opcao}
              </option>
            ))}
          </select>
        </label>
      );
    case "sim_nao":
      return (
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-semibold text-gray-700">
          <input type="checkbox" checked={valor === true} onChange={(e) => aoMudar(e.target.checked)} className="h-4 w-4 accent-green-800" />
          {campo.rotulo}
        </label>
      );
    case "texto_longo":
      return (
        <label className={ROTULO}>
          {campo.rotulo}
          <textarea value={valor ?? ""} onChange={(e) => aoMudar(e.target.value)} placeholder={campo.exemplo} maxLength={2000} rows={3} className={CAMPO} />
        </label>
      );
    default:
      return (
        <label className={ROTULO}>
          {campo.rotulo}
          <input type="text" value={valor ?? ""} onChange={(e) => aoMudar(e.target.value)} placeholder={campo.exemplo} maxLength={120} className={CAMPO} />
        </label>
      );
  }
}

/**
 * Campos da ficha técnica (lista vinda da API) no formulário do produto ou do serviço.
 * `ficha` é o objeto { [campo]: valor }; aoMudar recebe a ficha nova.
 */
export function CamposFichaTecnica({ campos, ficha, aoMudar }) {
  const atual = ficha ?? {};
  return (
    <div className="space-y-4">
      {campos.map((campo) => (
        <Campo key={campo.id} campo={campo} valor={atual[campo.id]} aoMudar={(valor) => aoMudar({ ...atual, [campo.id]: valor })} />
      ))}
    </div>
  );
}
