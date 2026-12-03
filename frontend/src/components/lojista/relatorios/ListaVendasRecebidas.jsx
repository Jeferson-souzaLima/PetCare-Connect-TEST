import { formatarData, formatarMoeda } from "@/utils/formatadores";

const nomeDaVenda = (venda) => `${venda.tipo === "pedido" ? "Pedido" : "Agendamento"} #${venda.referencia_id}`;
const taxasDaVenda = (venda) =>
  venda.comissao === null && venda.tarifa_gateway === null ? null : Number(venda.comissao || 0) + Number(venda.tarifa_gateway || 0);

function Devolvida() {
  return <span className="ml-2 rounded-pc-pill bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">Devolvida</span>;
}

/** Texto das taxas: comissão + tarifa; "tarifa pendente" quando o Mercado Pago ainda não informou. */
function Taxas({ venda }) {
  const taxas = taxasDaVenda(venda);
  return (
    <>
      {taxas === null ? "—" : `− ${formatarMoeda(taxas)}`}
      {venda.tarifa_gateway === null && venda.comissao !== null && (
        <span className="block text-xs text-amber-700">tarifa pendente</span>
      )}
    </>
  );
}

/**
 * Cada venda do período: quanto o cliente pagou, as taxas (comissão PetCare + tarifa Mercado Pago)
 * e quanto a loja recebe. Tabela no computador; cartões no celular.
 */
export function ListaVendasRecebidas({ vendas = [] }) {
  return (
    <section aria-labelledby="titulo-vendas-recebidas" className="rounded-[22px] bg-white p-5 shadow-pc-card sm:p-6">
      <h2 id="titulo-vendas-recebidas" className="text-xl font-bold text-pc-texto">Vendas do período</h2>
      <p className="mt-1 text-sm text-pc-texto-suave">Taxas = comissão PetCare + tarifa Mercado Pago.</p>

      {!vendas.length ? (
        <p className="mt-4 text-pc-texto-suave">Nenhuma venda paga no período.</p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-gray-100 md:hidden">
            {vendas.map((venda) => {
              const devolvida = venda.status === "estornado";
              return (
                <li key={venda.pagamento_id} className={`py-3 ${devolvida ? "text-gray-400" : ""}`}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold">
                      {nomeDaVenda(venda)}
                      {devolvida && <Devolvida />}
                    </p>
                    <p className="text-lg font-bold text-pc-verde-700">{formatarMoeda(devolvida ? 0 : venda.valor_liquido)}</p>
                  </div>
                  <p className="mt-0.5 text-sm text-pc-texto-suave">
                    {formatarData(venda.data)} · Cliente pagou {formatarMoeda(venda.valor)}
                    {venda.frete > 0 && ` (frete ${formatarMoeda(venda.frete)})`} · Taxas <Taxas venda={venda} />
                  </p>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-pc-texto-suave">
                  <th className="px-3 py-3 font-medium">Data</th>
                  <th className="px-3 py-3 font-medium">Venda</th>
                  <th className="px-3 py-3 text-right font-medium">Cliente pagou</th>
                  <th className="px-3 py-3 text-right font-medium">Taxas</th>
                  <th className="px-3 py-3 text-right font-semibold text-pc-texto">Você recebe</th>
                </tr>
              </thead>
              <tbody>
                {vendas.map((venda) => {
                  const devolvida = venda.status === "estornado";
                  return (
                    <tr key={venda.pagamento_id} className={`border-b last:border-0 ${devolvida ? "text-gray-400" : "text-pc-texto"}`}>
                      <td className="px-3 py-3">{formatarData(venda.data)}</td>
                      <td className="px-3 py-3">
                        {nomeDaVenda(venda)}
                        {devolvida && <Devolvida />}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {formatarMoeda(venda.valor)}
                        {venda.frete > 0 && <span className="block text-xs text-pc-texto-suave">frete {formatarMoeda(venda.frete)}</span>}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums"><Taxas venda={venda} /></td>
                      <td className="px-3 py-3 text-right text-base font-bold tabular-nums text-pc-verde-700">
                        {formatarMoeda(devolvida ? 0 : venda.valor_liquido)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-pc-texto-suave">
            &quot;—&quot; indica venda anterior ao recebimento direto na sua conta Mercado Pago.
          </p>
        </>
      )}
    </section>
  );
}
