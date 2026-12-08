import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { CAMPO, ROTULO } from "./estilosFormulario";
import { formatarMoeda } from "@/utils/formatadores";
import { distanciasDeExemplo, modoDoFrete, simularFrete, valoresDoModo } from "@/utils/frete";

const MODOS = [
  { id: "gratis", titulo: "Grátis", descricao: "O cliente não paga a entrega." },
  { id: "fixo", titulo: "Valor fixo", descricao: "O mesmo valor para qualquer distância." },
  { id: "distancia", titulo: "Por distância", descricao: "Uma taxa de saída mais um valor por km." },
];

function CampoValor({ rotulo, nome, valor, aoMudar, passo = "0.01", maximo, ajuda }) {
  return (
    <label className={ROTULO}>
      {rotulo}
      <input
        type="number"
        name={nome}
        min="0"
        max={maximo}
        step={passo}
        inputMode="decimal"
        value={valor ?? ""}
        onChange={(evento) => aoMudar(nome, evento.target.value)}
        className={CAMPO}
        required
      />
      {ajuda && <span className="mt-1 block text-xs font-normal text-gray-500">{ajuda}</span>}
    </label>
  );
}

/**
 * Entrega da loja: grátis, valor fixo ou por distância, até um raio. Usa os campos que a loja já tem
 * (taxa_entrega_fixa, taxa_entrega_por_km, raio_entrega_km). O simulador faz a mesma conta da API.
 * localizada: a loja foi achada no mapa (sem isso não há como calcular a distância).
 */
export function ConfiguracaoEntrega({ form, setForm, localizada }) {
  const [modo, setModo] = useState(() => modoDoFrete(form));
  const ativa = Boolean(Number(form.entrega_ativa));

  function mudarCampo(nome, valor) {
    setForm((atual) => ({ ...atual, [nome]: valor }));
  }

  function escolherModo(novo) {
    setModo(novo);
    setForm((atual) => ({ ...atual, ...valoresDoModo(novo, atual) }));
  }

  const exemplos = distanciasDeExemplo(form.raio_entrega_km);

  return (
    <div>
      <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
        <input
          type="checkbox"
          name="entrega_ativa"
          checked={ativa}
          onChange={(evento) => mudarCampo("entrega_ativa", evento.target.checked)}
          className="h-4 w-4 accent-green-700"
        />
        Ofereço entrega (e busca e entrega de pets)
      </label>

      {ativa && (
        <>
          {!localizada && (
            <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Ainda não achamos o endereço da loja no mapa, então os clientes não veem a entrega. Confira rua, número, cidade e CEP acima e salve.
            </p>
          )}

          <fieldset className="mt-5">
            <legend className={ROTULO}>Como você cobra a entrega?</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {MODOS.map((opcao) => (
                <label
                  key={opcao.id}
                  className={`cursor-pointer rounded-xl border p-3 text-sm ${modo === opcao.id ? "border-green-700 bg-green-50" : "border-gray-200 bg-white hover:border-green-300"}`}
                >
                  <span className="flex items-center gap-2 font-semibold text-gray-800">
                    <input type="radio" name="modo_entrega" value={opcao.id} checked={modo === opcao.id} onChange={() => escolherModo(opcao.id)} className="accent-green-700" />
                    {opcao.titulo}
                  </span>
                  <span className="mt-1 block text-gray-600">{opcao.descricao}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {modo === "fixo" && <CampoValor rotulo="Valor da entrega (R$)" nome="taxa_entrega_fixa" valor={form.taxa_entrega_fixa} aoMudar={mudarCampo} maximo={500} />}
            {modo === "distancia" && (
              <>
                <CampoValor rotulo="Taxa de saída (R$)" nome="taxa_entrega_fixa" valor={form.taxa_entrega_fixa} aoMudar={mudarCampo} maximo={500} ajuda="Cobrada em toda entrega. Pode ser 0." />
                <CampoValor rotulo="Valor por km (R$)" nome="taxa_entrega_por_km" valor={form.taxa_entrega_por_km} aoMudar={mudarCampo} maximo={50} />
              </>
            )}
            <CampoValor rotulo="Entrego até (km)" nome="raio_entrega_km" valor={form.raio_entrega_km} aoMudar={mudarCampo} passo="0.5" maximo={100} ajuda="Distância de carro. Mais longe que isso, o cliente não pode pedir entrega." />
          </div>

          {exemplos.length > 0 && (
            <div className="mt-5 rounded-xl bg-gray-50 p-4 text-sm">
              <p className="font-semibold text-gray-800">Quanto o cliente paga</p>
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                {exemplos.map((km) => {
                  const valor = simularFrete(form, km);
                  return (
                    <li key={km} className="flex justify-between gap-4 text-gray-700">
                      <span>A {km.toLocaleString("pt-BR")} km da loja</span>
                      <span className={valor === null ? "text-gray-400" : "font-semibold"}>
                        {valor === null ? "Sem entrega" : valor > 0 ? formatarMoeda(valor) : "Grátis"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-gray-500">
            <li>A distância é a do caminho de carro, da loja até o endereço do cliente.</li>
            <li>O mesmo valor vale para a busca e entrega de pets nos serviços: é cobrado uma vez só e cobre buscar e devolver o pet.</li>
            <li>O valor da entrega fica todo com você, sem comissão da PetCare.</li>
          </ul>
        </>
      )}
    </div>
  );
}
