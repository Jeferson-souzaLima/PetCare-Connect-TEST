import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Package, ShoppingCart, Tag } from "lucide-react";
import { useCarrinho } from "@/context/CarrinhoContext";
import { PrecoAnterior, SeloDesconto } from "@/components/ui/PrecoPromocional";
import { buscarProdutos } from "@/services/produtoService";
import { getMediaUrl } from "@/services/mediaUrl";
import { formatarMoeda } from "@/utils/formatadores";
import { itemDoCarrinho } from "@/utils/produtoRapido";

const QUANTAS = 4;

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
    <li className="flex items-center gap-3 rounded-pc-card bg-white p-3 shadow-pc-card">
      <Link to={`/produtos/${produto.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-pc-fundo">
          {imagem && !imagemFalhou ? (
            <img src={imagem} alt="" loading="lazy" className="h-full w-full object-contain p-1" onError={() => setImagemFalhou(true)} />
          ) : (
            <Package size={26} aria-hidden="true" className="text-pc-verde-700/40" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm font-semibold text-pc-texto">{produto.nome}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <PrecoAnterior produto={produto} />
            <span className="font-bold text-pc-verde-900">{formatarMoeda(produto.preco)}</span>
            <SeloDesconto produto={produto} />
          </span>
        </span>
      </Link>
      <button
        type="button"
        onClick={() => {
          if (adicionarItem(itemDoCarrinho(produto, 1))) setAdicionado(true);
        }}
        aria-label={adicionado ? `${produto.nome} adicionado ao carrinho` : `Adicionar ${produto.nome} ao carrinho`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-pc-verde-700 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pc-verde-900 focus-visible:ring-offset-2"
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
  const tituloId = useId();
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
    <section aria-labelledby={tituloId}>
      <h2 id={tituloId} className="mb-3 flex items-center gap-2 text-lg font-bold text-pc-texto md:text-xl">
        <Tag size={22} aria-hidden="true" className="shrink-0 text-pc-verde-700" />
        Ofertas Especiais
      </h2>
      <ul className="grid gap-3 lg:grid-cols-2">
        {ofertas.map((produto) => (
          <OfertaLinha key={produto.id} produto={produto} />
        ))}
      </ul>
    </section>
  );
}
