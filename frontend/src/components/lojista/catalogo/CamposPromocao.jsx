import { CAMPO, ROTULO } from "@/components/lojista/estilosFormulario";
import { formatarDataISO, formatarMoeda } from "@/utils/formatadores";
import { descontoPercentual } from "@/utils/precoProduto";

const hojeLocal = () => new Date().toLocaleDateString("en-CA");

/** Como o cliente vai ver a promoção, ou o que falta para ela valer. */
function Previa({ preco, promocional, ate }) {
  if (promocional === "" || promocional === null || promocional === undefined) {
    return <p className="text-xs text-pc-texto-suave">Opcional. Deixe em branco para vender pelo preço normal.</p>;
  }
  const desconto = descontoPercentual({ preco: promocional, preco_original: preco });
  if (!desconto) {
    return <p className="text-xs font-semibold text-red-700">O preço promocional precisa ser menor que o preço normal.</p>;
  }
  if (ate && ate < hojeLocal()) {
    return <p className="text-xs font-semibold text-amber-800">Essa data já passou: a promoção não está valendo.</p>;
  }
  return (
    <p className="text-xs text-pc-verde-700">
      Os clientes verão: de <s>{formatarMoeda(preco)}</s> por <strong>{formatarMoeda(promocional)}</strong> (-{desconto}%)
      {ate ? ` até ${formatarDataISO(ate)}.` : ", até você tirar a promoção."}
    </p>
  );
}

/** Preço promocional e data de fim (opcionais) no cadastro do produto. */
export function CamposPromocao({ form, aoMudar }) {
  return (
    <fieldset className="space-y-2 rounded-xl bg-pc-verde-100/60 p-3">
      <legend className="sr-only">Promoção</legend>
      <div className="grid grid-cols-2 gap-3">
        <label className={ROTULO}>
          Preço promocional (R$)
          <input
            type="number"
            step="0.01"
            min="0.01"
            inputMode="decimal"
            placeholder="Opcional"
            value={form.preco_promocional ?? ""}
            onChange={(e) => aoMudar({ preco_promocional: e.target.value })}
            className={CAMPO}
          />
        </label>
        <label className={ROTULO}>
          Promoção até
          <input
            type="date"
            value={form.promocao_ate ?? ""}
            onChange={(e) => aoMudar({ promocao_ate: e.target.value })}
            disabled={!form.preco_promocional}
            className={`${CAMPO} disabled:opacity-50`}
          />
        </label>
      </div>
      <Previa preco={form.preco} promocional={form.preco_promocional} ate={form.promocao_ate} />
    </fieldset>
  );
}
