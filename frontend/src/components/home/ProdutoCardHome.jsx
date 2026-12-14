import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Package, ShoppingCart } from "lucide-react";
import { useCarrinho } from "@/context/CarrinhoContext";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { PrecoAnterior, SeloDesconto } from "@/components/ui/PrecoPromocional";
import { SelosProduto } from "@/components/ui/SelosProduto";
import { getMediaUrl } from "@/services/mediaUrl";
import { VisualizacaoRapidaProduto } from "@/components/modals/visualizacao-produto/VisualizacaoRapidaProduto";
import { useVisualizacaoRapida } from "@/hooks/useVisualizacaoRapida";
import { formatarMoeda } from "@/utils/formatadores";
import { avisoEstoqueBaixo, itemDoCarrinho } from "@/utils/produtoRapido";
import { descontoPercentual } from "@/utils/precoProduto";

/**
 * Card de produto da vitrine. O coração aparece para todos (o visitante vai para o login ao tocar).
 * indisponivel: a loja não recebe online (selo "Indisponível" e sem adicionar ao carrinho).
 */
export function ProdutoCardHome({ produto, indisponivel = false }) {
  const { adicionarItem } = useCarrinho();
  const [adicionado, setAdicionado] = useState(false);
  const [imagemFalhou, setImagemFalhou] = useState(false);
  const rapida = useVisualizacaoRapida();
  const imagem = getMediaUrl(produto.imagens?.[0]?.caminho);
  const podeComprar = Boolean(produto?.id && produto?.loja?.id) && !indisponivel;

  useEffect(() => {
    if (!adicionado) return undefined;
    const id = setTimeout(() => setAdicionado(false), 2500);
    return () => clearTimeout(id);
  }, [adicionado]);

  function adicionar() {
    if (!podeComprar) return;
    const entrou = adicionarItem(itemDoCarrinho(produto, 1));
    if (entrou) setAdicionado(true);
  }

  return (
    <article className="relative flex h-full flex-col rounded-pc-card bg-white p-3 shadow-pc-card">
      {/* Como no mockup: Oferta/Mais vendido à esquerda, -N% à direita; o favorito desce para não cobrir o desconto. */}
      <SelosProduto produto={produto} className="absolute left-2 top-2 z-10" />
      {indisponivel ? (
        <span className="pointer-events-none absolute right-2 top-2 z-10 rounded-pc-pill bg-black/45 px-2 py-0.5 text-xs font-semibold text-white">Indisponível</span>
      ) : (
        <SeloDesconto produto={produto} className="pointer-events-none absolute right-2 top-2 z-10" />
      )}
      <FavoriteButton tipo="produto" referenciaId={produto.id} pequeno className={`absolute right-2 z-10 ${indisponivel || descontoPercentual(produto) ? "top-9" : "top-2"}`} />
      <Link to={`/produtos/${produto.id}`} onClick={(evento) => rapida.aoClicarProduto(evento, produto.id)} className="flex flex-1 flex-col rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40">
        <span className="flex h-28 items-center justify-center">
          {imagem && !imagemFalhou ? (
            <img src={imagem} alt="" loading="lazy" className="h-full w-full object-contain" onError={() => setImagemFalhou(true)} />
          ) : (
            <Package size={40} aria-hidden="true" className="text-pc-verde-700/40" />
          )}
        </span>
        <span className="mt-2 line-clamp-2 text-sm font-semibold text-pc-texto">{produto.nome}</span>
        {produto.loja?.nome && <span className="mt-0.5 truncate text-xs text-pc-texto-suave">{produto.loja.nome}</span>}
        {avisoEstoqueBaixo(produto) && <span className="mt-0.5 text-xs font-semibold text-amber-700">{avisoEstoqueBaixo(produto)}</span>}
      </Link>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="flex min-w-0 flex-col leading-tight">
          <PrecoAnterior produto={produto} />
          <span className="text-base font-bold text-pc-verde-900">{formatarMoeda(produto.preco)}</span>
        </span>
        <button
          type="button"
          onClick={adicionar}
          disabled={!podeComprar}
          aria-label={adicionado ? `${produto.nome} adicionado ao carrinho` : `Adicionar ${produto.nome} ao carrinho`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-pc-verde-700 text-white disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pc-verde-900 focus-visible:ring-offset-2"
        >
          {adicionado ? <Check size={20} aria-hidden="true" /> : <ShoppingCart size={20} aria-hidden="true" />}
        </button>
      </div>
      {rapida.produtoId && <VisualizacaoRapidaProduto produtoId={rapida.produtoId} aoFechar={rapida.fechar} />}
      <span className="sr-only" aria-live="polite">{adicionado ? "Produto adicionado ao carrinho." : ""}</span>
    </article>
  );
}
