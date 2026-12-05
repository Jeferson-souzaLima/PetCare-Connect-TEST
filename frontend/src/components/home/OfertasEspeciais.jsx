import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Package, ShoppingCart, Tag } from "lucide-react";
import { useCarrinho } from "@/context/CarrinhoContext";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { PrecoAnterior, SeloDesconto } from "@/components/ui/PrecoPromocional";
import { buscarProdutos } from "@/services/produtoService";
import { getMediaUrl } from "@/services/mediaUrl";
import { formatarMoeda } from "@/utils/formatadores";
import { itemDoCarrinho } from "@/utils/produtoRapido";
import { PainelSecaoHome } from "./PainelSecaoHome";

const QUANTAS = 4;

/** Uma oferta em linha: foto, nome, "-N%", de/por, favoritar e carrinho. */
function OfertaLinha({ produto }) {
  const { adicionarItem } = useCarrinho();
  const [adicionado, setAdicionado] = useState(false);
  const [imagemFalhou, setImagemFalhou] = useState(false);
  const imagem = getMediaUrl(produto.imagens?.[0]?.caminho);

  useEffect(() => {
    if (!adicionado) return undefined;
    const id = setTimeout(() => setAdicionado(false), 2500);
    return () => clearTimeout(id);
  }, [adicionado]);

  return (
    <li className="relative flex items-center gap-3 rounded-pc-card bg-white p-3 shadow-pc-card">
      <Link to={`/produtos/${produto.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40">
        <span className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden">
          {imagem && !imagemFalhou ? (
            <img src={imagem} alt="" loading="lazy" className="h-full w-full object-contain" onError={() => setImagemFalhou(true)} />
          ) : (
            <Package size={28} aria-hidden="true" className="text-pc-verde-700/40" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          {/* O "-N%" fica no canto direito e o nome contorna o selo (como no mockup). */}
          <span className="block font-bold leading-tight text-pc-texto">
            <SeloDesconto produto={produto} cor="amarelo" className="float-right ml-2" />
            {produto.nome}
          </span>
          <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <PrecoAnterior produto={produto} />
            <span className="text-lg font-bold text-pc-verde-900">{formatarMoeda(produto.preco)}</span>
          </span>
        </span>
      </Link>
      <FavoriteButton tipo="produto" referenciaId={produto.id} pequeno className="absolute left-1.5 top-1.5 z-10" />
      <button
        type="button"
        onClick={() => {
          if (adicionarItem(itemDoCarrinho(produto, 1))) setAdicionado(true);
        }}
        aria-label={adicionado ? `${produto.nome} adicionado ao carrinho` : `Adicionar ${produto.nome} ao carrinho`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-pc-verde-900 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pc-verde-900 focus-visible:ring-offset-2"
      >
        {adicionado ? <Check size={20} aria-hidden="true" /> : <ShoppingCart size={20} aria-hidden="true" />}
      </button>
    </li>
  );
}

/**
 * Ofertas Especiais: produtos com promoção valendo, do maior desconto ao menor.
 * Sem nenhuma promoção (ou se a busca falhar) a seção não aparece.
 */
export function OfertasEspeciais() {
  const [ofertas, setOfertas] = useState([]);

  useEffect(() => {
    let vivo = true;
    buscarProdutos(1, QUANTAS, { promocao: 1 })
      .then((resultado) => vivo && setOfertas(resultado?.dados ?? []))
      .catch((erro) => console.error("Erro ao carregar as ofertas:", erro?.response?.status ?? erro?.message));
    return () => {
      vivo = false;
    };
  }, []);

  if (!ofertas.length) return null;

  return (
    <PainelSecaoHome titulo="Ofertas Especiais" icone={Tag} verTodos="/produtos?ordem=ofertas" textoVerTodos="Ver todas" destaque>
      <ul className="grid gap-2.5 lg:grid-cols-2">
        {ofertas.map((produto) => (
          <OfertaLinha key={produto.id} produto={produto} />
        ))}
      </ul>
    </PainelSecaoHome>
  );
}
