import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import MensagemStatus from "@/components/ui/MensagemStatus";
import { AvisoPedidos } from "@/components/meus-pedidos/elementosPedido";
import { CartaoMeuPedido } from "@/components/meus-pedidos/CartaoMeuPedido";
import { useMeusPedidos } from "@/hooks/useMeusPedidos";

/** Lista de pedidos do cliente; os detalhes de cada um ficam em /meus-pedidos/:id. */
export default function MeusPedidosPage() {
  const { pedidos, estado } = useMeusPedidos();

  // Celular: espaço no fim para a barra inferior flutuante não cobrir o conteúdo (como na home).
  return (
    <div className="min-h-screen bg-pc-fundo pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-12">
      <div className="mx-auto max-w-3xl px-4 py-4 md:py-8">
        <AvisoPedidos />

        <Link
          to="/"
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg text-sm font-semibold text-pc-verde-700 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          Voltar para o início
        </Link>

        <div className="mt-3 flex items-center gap-4">
          <img src="/midia/site/pedidos/meus-pedidos.webp" alt="" className="h-24 w-24 shrink-0 object-contain sm:h-28 sm:w-28" />
          <div className="min-w-0">
            <h1 className="text-3xl font-bold leading-tight text-pc-verde-700">Meus pedidos</h1>
            <p className="mt-1 text-sm text-pc-texto-suave">Acompanhe seus pedidos e histórico.</p>
          </div>
        </div>

        <div className="mt-6 space-y-4">
          {estado === "carregando" && <p className="py-10 text-center text-pc-texto-suave">Carregando pedidos...</p>}

          {estado === "erro" && (
            <MensagemStatus mensagem={{ tipo: "erro", texto: "Não foi possível carregar seus pedidos. Tente novamente em instantes." }} />
          )}

          {estado === "pronto" && pedidos.length === 0 && (
            <div className="rounded-[22px] bg-white p-8 text-center shadow-pc-card">
              <h2 className="text-lg font-bold text-pc-texto">Nenhum pedido ainda</h2>
              <p className="mt-1 text-sm text-pc-texto-suave">Quando você finalizar uma compra, ela aparece aqui.</p>
              <Link
                to="/produtos"
                className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-pc-pill bg-pc-verde-900 px-6 font-semibold text-white hover:bg-pc-verde-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40"
              >
                Ver produtos
              </Link>
            </div>
          )}

          {pedidos.map((pedido) => (
            <CartaoMeuPedido key={pedido.id} pedido={pedido} />
          ))}
        </div>
      </div>
    </div>
  );
}
