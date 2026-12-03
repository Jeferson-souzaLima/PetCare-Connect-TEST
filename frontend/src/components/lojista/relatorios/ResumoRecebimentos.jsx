import { AlertTriangle, Wallet } from "lucide-react";
import { formatarMoeda } from "@/utils/formatadores";

const contagem = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;

function Linha({ rotulo, valor, detalhe, destaque = false, recuo = false, negativo = false }) {
  return (
    <div className={`flex items-start justify-between gap-4 py-1.5 ${recuo ? "pl-4 text-pc-texto-suave" : "text-pc-texto"}`}>
      <dt className={destaque ? "font-bold" : ""}>
        {rotulo}
        {detalhe && <span className="block text-xs font-normal text-pc-texto-suave">{detalhe}</span>}
      </dt>
      <dd className={`shrink-0 tabular-nums ${destaque ? "font-bold" : ""} ${negativo ? "text-red-700" : ""}`}>
        {negativo ? `− ${formatarMoeda(valor)}` : formatarMoeda(valor)}
      </dd>
    </div>
  );
}

function CartaoPequeno({ titulo, valor, detalhe }) {
  return (
    <div className="rounded-pc-card bg-white p-4 shadow-pc-card">
      <p className="text-sm text-pc-texto-suave">{titulo}</p>
      <p className="mt-1 text-xl font-bold text-pc-texto">{valor}</p>
      {detalhe && <p className="mt-0.5 text-xs text-pc-texto-suave">{detalhe}</p>}
    </div>
  );
}

/**
 * Quanto a loja recebeu no período e de onde vem: pago pelos clientes (itens + frete, um pagamento só),
 * menos a comissão PetCare (só sobre os itens) e a tarifa do Mercado Pago (sobre o total pago).
 */
export function ResumoRecebimentos({ resumo }) {
  return (
    <section aria-labelledby="titulo-recebimentos" className="space-y-4">
      <div className="rounded-[22px] bg-white p-5 shadow-pc-card sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-pc-verde-100">
            <Wallet aria-hidden="true" className="h-6 w-6 text-pc-verde-700" />
          </span>
          <div>
            <h2 id="titulo-recebimentos" className="text-sm font-semibold text-pc-texto-suave">Você recebeu no período</h2>
            <p className="text-3xl font-bold text-pc-verde-700 sm:text-4xl">{formatarMoeda(resumo.valor_liquido)}</p>
          </div>
        </div>

        <dl className="mt-5 border-t border-gray-100 pt-3 text-sm sm:text-base">
          <Linha rotulo="Pago pelos clientes" valor={resumo.pago_pelos_clientes} />
          <Linha rotulo="Produtos e serviços" valor={resumo.valor_itens} recuo />
          <Linha rotulo="Frete e busca e entrega" valor={resumo.frete_total} recuo />
          <Linha
            rotulo="Comissão PetCare"
            detalhe="Sobre produtos e serviços. O frete não tem comissão."
            valor={resumo.comissao_total}
            negativo
          />
          <Linha
            rotulo="Tarifa Mercado Pago"
            detalhe="Sobre o total pago, incluindo o frete."
            valor={resumo.tarifa_total}
            negativo
          />
          <div className="mt-2 border-t border-gray-100 pt-2">
            <Linha rotulo="Você recebe" valor={resumo.valor_liquido} destaque />
          </div>
        </dl>

        <p className="mt-3 text-xs text-pc-texto-suave">
          O pagamento cai na sua conta Mercado Pago já com a comissão e a tarifa descontadas.
        </p>

        {resumo.vendas_sem_tarifa > 0 && (
          <p role="status" className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            {resumo.vendas_sem_tarifa === 1 ? "1 venda ainda está" : `${resumo.vendas_sem_tarifa} vendas ainda estão`} sem a
            tarifa informada pelo Mercado Pago. O valor recebido pode diminuir um pouco quando ela chegar.
          </p>
        )}

        {resumo.devolucoes > 0 && (
          <p className="mt-3 text-sm text-pc-texto-suave">
            {resumo.devolucoes === 1 ? "1 venda foi devolvida" : `${resumo.devolucoes} vendas foram devolvidas`} ao cliente no período
            ({formatarMoeda(resumo.devolvido_total)}), fora dos valores acima.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CartaoPequeno titulo="Recebido em produtos" valor={formatarMoeda(resumo.liquido_produtos)} detalhe={contagem(resumo.pedidos_pagos, "pedido pago", "pedidos pagos")} />
        <CartaoPequeno titulo="Recebido em serviços" valor={formatarMoeda(resumo.liquido_servicos)} detalhe={contagem(resumo.agendamentos_pagos, "agendamento pago", "agendamentos pagos")} />
        <CartaoPequeno titulo="Recebido por pedido" valor={formatarMoeda(resumo.recebido_medio_pedido)} detalhe="Média no período" />
        <CartaoPequeno titulo="Devolvido" valor={formatarMoeda(resumo.devolvido_total)} detalhe={contagem(resumo.devolucoes, "venda devolvida", "vendas devolvidas")} />
      </div>
    </section>
  );
}
