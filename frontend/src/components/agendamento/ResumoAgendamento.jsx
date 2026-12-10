import { ClipboardCheck } from "lucide-react";

import CabecalhoSecao from "../ui/CabecalhoSecao";
import EnderecoLinhas from "../endereco/EnderecoLinhas";
import { BlocoRevisao } from "../compra/BlocoRevisao";
import { DistanciaDoFrete } from "../entrega/DistanciaDoFrete";
import { formatarDataISO, formatarMoeda } from "../../utils/formatadores";

/** Valor da busca e entrega no resumo: nunca "R$ 0,00" quando ainda não foi calculado. */
function textoDaBusca(frete) {
  if (frete.estado === "calculando") return "Calculando...";
  if (frete.estado === "sem_endereco") return "Informe o endereço";
  if (!frete.pronto) return "Indisponível";
  return frete.frete > 0 ? formatarMoeda(frete.frete) : "Grátis";
}

/**
 * Revisão do agendamento em um card só: pet, data e horário, atendimento (com "Alterar" levando à
 * etapa de cada parte), valores e total. children: observações e o botão de pagar, no mesmo card.
 * frete: resultado de useFreteEntrega; endereco: o endereço da busca e entrega.
 */
export default function ResumoAgendamento({ pets, petSelecionado, data, hora, transporte, endereco, frete, precoServico, total, aoAlterar, children }) {
  const pet = pets.find((p) => String(p.id) === String(petSelecionado));
  const buscaEntrega = transporte === "com";

  return (
    <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <CabecalhoSecao icon={ClipboardCheck} titulo="Confira seu agendamento" descricao="Revise tudo antes de ir para o pagamento." className="mb-4" />

      <BlocoRevisao titulo="Pet" aoAlterar={() => aoAlterar(0)}>
        <p className="text-sm font-semibold text-gray-800">{pet?.nome || "-"}</p>
      </BlocoRevisao>

      <BlocoRevisao titulo="Data e horário" aoAlterar={() => aoAlterar(1)}>
        <p className="text-sm text-gray-800">{data && hora ? `${formatarDataISO(data)} às ${hora}` : "-"}</p>
      </BlocoRevisao>

      <BlocoRevisao titulo="Atendimento" aoAlterar={() => aoAlterar(2)}>
        {buscaEntrega ? (
          <>
            <p className="text-sm font-semibold text-gray-800">Busca e entrega</p>
            {endereco && <EnderecoLinhas endereco={endereco} />}
            <DistanciaDoFrete frete={frete} />
          </>
        ) : (
          <p className="text-sm font-semibold text-gray-800">Levo meu pet até a loja</p>
        )}
      </BlocoRevisao>

      <div className="space-y-2 border-t border-gray-100 pt-4 text-sm">
        <div className="flex justify-between gap-4">
          <span className="text-gray-600">Serviço</span>
          <span className="font-medium text-gray-800">{formatarMoeda(precoServico)}</span>
        </div>
        {buscaEntrega && (
          <div className="flex justify-between gap-4">
            <span className="text-gray-600">
              Busca e entrega <span className="text-xs">(buscar e devolver)</span>
            </span>
            <span className="font-medium text-gray-800">{textoDaBusca(frete)}</span>
          </div>
        )}
        <div className="flex items-end justify-between gap-4 border-t border-gray-100 pt-3">
          <span className="text-gray-600">Total</span>
          <span className="text-2xl font-bold text-[#0E5617]">{formatarMoeda(total)}</span>
        </div>
      </div>

      {children}
    </section>
  );
}
