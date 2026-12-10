import { CreditCard } from "lucide-react";

import { formatarMoeda } from "../../utils/formatadores";

/** Texto do frete no resumo: nunca "R$ 0,00" quando o frete não foi calculado. */
function textoDoFrete(retirada, frete) {
  if (retirada === "retirada") return "Retirada na loja";
  if (frete.estado === "calculando") return "Calculando...";
  if (frete.estado === "sem_endereco") return "Informe o endereço";
  if (frete.estado !== "ok") return "Indisponível";
  return frete.frete > 0 ? formatarMoeda(frete.frete) : "Grátis";
}

/**
 * Totais do pedido. Na revisão (com onFinalizar), também a mensagem de erro, o botão que leva ao
 * pagamento (liberado só quando podeFinalizar) e o aviso do Mercado Pago embaixo dele.
 * embutido: dentro do card da revisão (sem card próprio). frete: resultado de useFreteEntrega.
 */
export default function ResumoPedido({
  totalFormatado,
  totalComFreteFormatado,
  retirada,
  frete,
  quantidadeItens,
  erro,
  finalizando,
  podeFinalizar,
  onFinalizar,
  embutido = false,
}) {
  const Quadro = embutido ? "div" : "section";
  return (
    <Quadro className={embutido ? "border-t border-gray-100 pt-4" : "mt-8 bg-white border border-gray-200 rounded-2xl p-5 shadow-sm"}>
      {!embutido && (
        <h2 className="text-lg font-bold text-gray-800 mb-4">
          Resumo do pedido
        </h2>
      )}

      <div className="space-y-2 text-sm">
        <div className="flex items-center justify-between gap-4">
          <span className="text-gray-600">
            Total dos produtos
          </span>

          <span className="font-medium text-gray-800">
            {totalFormatado}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-gray-600">
            Frete
          </span>

          <span className="font-medium text-gray-800">
            {textoDoFrete(retirada, frete)}
          </span>
        </div>
      </div>

      <div className="my-4 border-t border-gray-200" />

      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm text-gray-500">
            Total
          </p>

          <p className="text-2xl font-bold text-gray-800">
            {totalComFreteFormatado}
          </p>
        </div>

        <p className="text-xs text-gray-500 text-right">
          {quantidadeItens}{" "}
          {quantidadeItens === 1 ? "item" : "itens"}
        </p>
      </div>

      {onFinalizar && (
        <>
          {erro && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3">
              <p className="text-sm text-red-700">
                {erro}
              </p>
            </div>
          )}

          <button
            type="button"
            disabled={finalizando || !podeFinalizar}
            onClick={onFinalizar}
            className="
              mt-5
              w-full
              flex
              items-center
              justify-center
              gap-2
              rounded-xl
              bg-[#0E5617]
              text-white
              py-4
              px-5
              font-bold
              shadow-md
              hover:bg-[#0b4612]
              hover:shadow-lg
              active:scale-[0.99]
              transition-all
              disabled:opacity-60
              disabled:cursor-not-allowed
            "
          >
            {finalizando ? (
              "Preparando pagamento..."
            ) : (
              <>
                Ir para pagamento
                <CreditCard className="w-5 h-5" />
              </>
            )}
          </button>

          <p className="mt-3 text-center text-xs text-gray-500">
            Você escolherá <strong>Pix ou cartão</strong> com segurança no Checkout do Mercado Pago.
          </p>
        </>
      )}
    </Quadro>
  );
}
