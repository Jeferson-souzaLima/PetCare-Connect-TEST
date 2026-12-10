import { ClipboardCheck } from "lucide-react";

import CabecalhoSecao from "../ui/CabecalhoSecao";
import EnderecoLinhas from "../endereco/EnderecoLinhas";
import { BlocoRevisao } from "../compra/BlocoRevisao";
import { DistanciaDoFrete } from "../entrega/DistanciaDoFrete";
import { formatarMoeda } from "../../utils/formatadores";

/**
 * Última etapa do carrinho: tudo o que vai para o pedido, em leitura, com "Alterar" levando
 * à etapa de cada parte (aoAlterar recebe o índice da etapa). children: os totais e o pagamento,
 * no mesmo card.
 */
export default function RevisaoPedido({ itens, nomeLoja, retirada, endereco, frete, contato, aoAlterar, children }) {
  return (
    <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
      <CabecalhoSecao icon={ClipboardCheck} titulo="Confira seu pedido" descricao="Revise tudo antes de ir para o pagamento." className="mb-4" />

      <BlocoRevisao titulo="Itens" aoAlterar={() => aoAlterar(0)}>
        <ul className="space-y-1.5 text-sm">
          {itens.map((item) => (
            <li key={item.item_id} className="flex justify-between gap-4">
              <span className="min-w-0 text-gray-800">
                <span className="font-semibold">{item.quantidade}×</span> {item.nome_item}
              </span>
              <span className="shrink-0 font-medium text-gray-800">{formatarMoeda(Number(item.preco_unitario) * item.quantidade)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-gray-500">Vendido por {nomeLoja}</p>
      </BlocoRevisao>

      <BlocoRevisao titulo="Entrega" aoAlterar={() => aoAlterar(1)}>
        {retirada === "entrega" ? (
          <>
            <p className="text-sm font-semibold text-gray-800">Receber em casa</p>
            {endereco && <EnderecoLinhas endereco={endereco} />}
            <DistanciaDoFrete frete={frete} />
          </>
        ) : (
          <p className="text-sm text-gray-800">
            <span className="font-semibold">Retirar na loja</span> · {nomeLoja}
          </p>
        )}
      </BlocoRevisao>

      <BlocoRevisao titulo="Contato" aoAlterar={() => aoAlterar(2)}>
        <p className="text-sm text-gray-800">{contato.nome}</p>
        <p className="text-sm text-gray-600">{contato.telefone}</p>
      </BlocoRevisao>

      {children}
    </section>
  );
}
