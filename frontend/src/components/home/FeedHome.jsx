import { Fragment, useEffect, useId, useRef } from "react";
import { Compass, MapPin, RotateCcw } from "lucide-react";
import { useFeedHome } from "@/hooks/useFeedHome";
import { useImpulsionados } from "@/hooks/useImpulsionados";
import { BannerPatrocinado } from "@/components/servicos/BannerPatrocinado";
import { bannerDepoisDe, chaveDoFeed, comecaMaisLonge } from "@/utils/feed";
import { ProdutoCardHome } from "./ProdutoCardHome";
import { ServicoLinhaFeed } from "./ServicoLinhaFeed";

const BOTAO_TENTAR =
  "inline-flex min-h-[40px] items-center gap-1.5 rounded-pc-pill px-3 font-semibold text-pc-verde-700 hover:bg-pc-verde-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pc-verde-700";

/** Carrega a próxima página quando o fim do feed chega perto da tela. */
function useAoChegarNoFim(ativo, aoChegar) {
  const ref = useRef(null);
  useEffect(() => {
    const elemento = ref.current;
    if (!elemento || !ativo) return undefined;
    const observador = new IntersectionObserver((entradas) => entradas[0].isIntersecting && aoChegar(), { rootMargin: "600px" });
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [ativo, aoChegar]);
  return ref;
}

function ItemDoFeed({ item, logado }) {
  if (item.tipo === "servico") {
    return (
      <li className="col-span-full">
        <ServicoLinhaFeed servico={item} />
      </li>
    );
  }
  return (
    <li className="self-stretch">
      <ProdutoCardHome produto={item} logado={logado} />
    </li>
  );
}

/**
 * Feed infinito abaixo das faixas da home: produtos e serviços em rodízio entre as lojas
 * (no máximo 1 item de cada loja por rodada; com localização, as mais perto primeiro).
 */
export function FeedHome({ logado }) {
  const tituloId = useId();
  const feed = useFeedHome();
  const impulsionados = useImpulsionados();
  const fimRef = useAoChegarNoFim(feed.estado === "ok" && feed.temMais && !feed.falhouMais, feed.carregarMais);

  if (feed.estado === "vazio") return null;

  return (
    <section aria-labelledby={tituloId}>
      <h2 id={tituloId} className="mb-3 flex items-center gap-2 text-lg font-bold text-pc-texto md:text-xl">
        <Compass size={22} aria-hidden="true" className="shrink-0 text-pc-verde-700" />
        Para você explorar
      </h2>

      {feed.estado === "carregando" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Carregando mais produtos e serviços">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-60 animate-pulse rounded-pc-card bg-white shadow-pc-card motion-reduce:animate-none" />
          ))}
        </div>
      )}

      {feed.estado === "erro" && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-pc-card bg-white p-4 text-sm shadow-pc-card">
          <span>Não foi possível carregar agora.</span>
          <button type="button" onClick={feed.tentarDeNovo} className={BOTAO_TENTAR}>
            <RotateCcw size={16} aria-hidden="true" /> Tentar de novo
          </button>
        </div>
      )}

      {feed.estado === "ok" && (
        <>
          {/* Produtos em grade, todos do mesmo tamanho; serviços em linha, na largura toda.
              grid-flow-row-dense: a linha do serviço não deixa buraco na grade de produtos. */}
          <ul className="grid grid-flow-row-dense grid-cols-2 items-start gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {feed.itens.map((item, indice) => {
              // Serviço impulsionado (pago pela loja) a cada 10 itens, revezando.
              const banner = bannerDepoisDe(indice, impulsionados);
              return (
                <Fragment key={chaveDoFeed(item)}>
                  {comecaMaisLonge(feed.itens, indice) && (
                    <li className="col-span-full mt-2 flex items-center gap-2 text-sm font-semibold text-pc-texto-suave">
                      <MapPin size={16} aria-hidden="true" /> Mais longe de você
                    </li>
                  )}
                  <ItemDoFeed item={item} logado={logado} />
                  {banner && (
                    <li className="col-span-full">
                      <BannerPatrocinado servico={banner} />
                    </li>
                  )}
                </Fragment>
              );
            })}
          </ul>

          <div ref={fimRef} className="flex min-h-[3rem] items-center justify-center py-4 text-sm text-pc-texto-suave" aria-live="polite">
            {feed.carregandoMais && "Carregando mais..."}
            {feed.falhouMais && (
              <button type="button" onClick={feed.tentarMaisDeNovo} className={BOTAO_TENTAR}>
                <RotateCcw size={16} aria-hidden="true" /> Carregar mais
              </button>
            )}
            {!feed.temMais && "Você viu tudo por aqui."}
          </div>
        </>
      )}
    </section>
  );
}
