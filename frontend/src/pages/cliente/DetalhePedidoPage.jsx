import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, Package, Store, Truck } from "lucide-react";
import MensagemStatus from "@/components/ui/MensagemStatus";
import { AvisoPedidos, FotoPedido, SeloStatusPedido } from "@/components/meus-pedidos/elementosPedido";
import { useMeusPedidos } from "@/hooks/useMeusPedidos";
import pedidoService from "@/services/pedidoService";
import { formatarData, formatarMoeda } from "@/utils/formatadores";

// O cliente só cancela antes do preparo (regra validada no backend).
const STATUS_CANCELAVEIS = ["aguardando_pagamento", "pago"];
const CARTAO = "rounded-[22px] bg-white shadow-pc-card";
const FOCO = "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40";

function ItemDoPedido({ item }) {
  return (
    <li className="flex items-center gap-4 py-3">
      <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-pc-verde-100">
        <FotoPedido caminho={item.imagem} className="h-16 w-16 rounded-lg object-contain" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-bold uppercase text-pc-texto">{item.nome_item}</p>
        <p className="mt-1 text-pc-texto-suave">
          {item.quantidade}x - {formatarMoeda(item.preco_unitario)}
        </p>
      </div>
      <strong className="shrink-0 text-lg text-pc-verde-700">{formatarMoeda(item.preco_unitario * item.quantidade)}</strong>
    </li>
  );
}

function ValoresDoPedido({ pedido }) {
  return (
    <section aria-label="Valores do pedido" className={`${CARTAO} p-3`}>
      <dl className="space-y-2 px-3 pt-2 text-pc-texto">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatarMoeda(pedido.subtotal)}</dd></div>
        <div className="flex justify-between"><dt>Entrega</dt><dd>{formatarMoeda(pedido.valor_entrega)}</dd></div>
      </dl>
      <p className="mt-3 flex items-center justify-between rounded-2xl bg-pc-verde-100 px-3 py-3 text-2xl font-bold text-pc-verde-700">
        <span>Total</span>
        <span>{formatarMoeda(pedido.total)}</span>
      </p>
    </section>
  );
}

/** Detalhes de um pedido do cliente: itens, forma de recebimento, valores e cancelamento. */
export default function DetalhePedidoPage() {
  const { id } = useParams();
  const { pedidos, estado, marcarCancelado } = useMeusPedidos();
  const [cancelando, setCancelando] = useState(false);
  const [aviso, setAviso] = useState(null);
  // A lista vem só com os pedidos do cliente logado: um id de outra pessoa não é encontrado.
  const pedido = pedidos.find((p) => String(p.id) === String(id));
  const entrega = pedido?.modalidade_entrega === "entrega";
  const IconeRecebimento = entrega ? Truck : Store;

  async function cancelar() {
    const confirmacao = pedido.status === "pago"
      ? `Cancelar o pedido #${pedido.id}? O valor pago será devolvido pelo Mercado Pago na mesma forma de pagamento.`
      : `Cancelar o pedido #${pedido.id}?`;
    if (!window.confirm(confirmacao)) return;

    setCancelando(true);
    setAviso(null);
    try {
      const resposta = await pedidoService.cancelarMeuPedido(pedido.id);
      marcarCancelado(pedido.id);
      setAviso({ tipo: "sucesso", texto: resposta.mensagem || "Pedido cancelado." });
    } catch (erro) {
      setAviso({ tipo: "erro", texto: erro.response?.data?.mensagem || "Não foi possível cancelar o pedido." });
    } finally {
      setCancelando(false);
    }
  }

  // Celular: espaço no fim para a barra inferior flutuante não cobrir o conteúdo (como na home).
  return (
    <div className="min-h-screen bg-pc-fundo pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-12">
      <div className="mx-auto max-w-3xl px-4 py-4 md:py-8">
        <AvisoPedidos />

        {estado === "carregando" && <p className="py-10 text-center text-pc-texto-suave">Carregando pedido...</p>}
        {estado === "erro" && (
          <div className="mt-6">
            <MensagemStatus mensagem={{ tipo: "erro", texto: "Não foi possível carregar o pedido. Tente novamente em instantes." }} />
          </div>
        )}
        {estado === "pronto" && !pedido && (
          <div className={`${CARTAO} mt-6 p-8 text-center`}>
            <h1 className="text-lg font-bold text-pc-texto">Pedido não encontrado</h1>
            <Link to="/meus-pedidos" className={`mt-4 inline-flex min-h-[44px] items-center font-semibold text-pc-verde-700 hover:underline ${FOCO}`}>
              Voltar para meus pedidos
            </Link>
          </div>
        )}

        {pedido && (
          <>
            <div className="mt-6 flex items-center gap-4">
              <Link
                to="/meus-pedidos"
                aria-label="Voltar para meus pedidos"
                className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white text-pc-texto shadow-pc-card hover:bg-gray-50 ${FOCO}`}
              >
                <ChevronLeft size={30} aria-hidden="true" />
              </Link>
              <h1 className="flex-1 whitespace-nowrap text-2xl font-bold text-pc-texto sm:text-3xl">Pedido #{pedido.id}</h1>
              <SeloStatusPedido status={pedido.status} comIcone />
            </div>
            <p className="ml-14 mt-1 flex items-center gap-3 text-pc-texto">
              <CalendarDays size={22} aria-hidden="true" className="shrink-0" />
              Realizado em {formatarData(pedido.data_pedido)}
            </p>

            <div className="mt-5 space-y-4">
              <MensagemStatus mensagem={aviso} />

              <section aria-labelledby="itens-do-pedido" className={`${CARTAO} px-5 pb-2 pt-4`}>
                <h2 id="itens-do-pedido" className="flex items-center gap-3 border-b border-gray-100 pb-3 text-lg font-bold text-pc-texto">
                  <Package size={26} aria-hidden="true" className="text-pc-verde-700" />
                  Itens do pedido
                </h2>
                <ul className="divide-y divide-gray-100">
                  {pedido.itens.map((item) => <ItemDoPedido key={item.item_id} item={item} />)}
                </ul>
              </section>

              <Link
                to={`/lojas/${pedido.loja_id}`}
                aria-label={`Forma de recebimento: ${entrega ? "entrega" : "retirada na loja"}. Ver a loja`}
                className={`flex items-center gap-3 rounded-[22px] bg-pc-verde-100 p-4 shadow-pc-card ${FOCO}`}
              >
                <span className="flex flex-col items-center gap-2 text-pc-verde-700">
                  <Store size={28} aria-hidden="true" />
                  <IconeRecebimento size={28} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold text-pc-verde-700">Forma de recebimento</span>
                  <span className="mt-2 block text-pc-texto">{entrega ? "Entrega no endereço" : "Retirada na loja"}</span>
                </span>
                <ChevronRight size={24} aria-hidden="true" className="shrink-0 text-pc-texto" />
              </Link>

              <ValoresDoPedido pedido={pedido} />

              {STATUS_CANCELAVEIS.includes(pedido.status) && (
                <div>
                  <button
                    type="button"
                    onClick={cancelar}
                    disabled={cancelando}
                    className="w-full rounded-xl border border-red-200 bg-white py-3 font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                  >
                    {cancelando ? "Cancelando..." : "Cancelar pedido"}
                  </button>
                  {pedido.status === "pago" && (
                    <p className="mt-2 text-xs text-pc-texto-suave">
                      Pedidos pagos podem ser cancelados até a loja começar o preparo. O valor é devolvido pelo Mercado Pago.
                    </p>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
