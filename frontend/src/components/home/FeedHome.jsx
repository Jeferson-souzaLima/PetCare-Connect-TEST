import { useEffect, useId, useRef } from "react";
import { ChevronDown, Compass, MapPin, RotateCcw, Scissors, Sparkles } from "lucide-react";
import { LojaCard } from "@/components/cards/LojaCard";
import { useFeedHome } from "@/hooks/useFeedHome";
import { useImpulsionados } from "@/hooks/useImpulsionados";
import { BannerPatrocinado } from "@/components/servicos/BannerPatrocinado";
import { BannerProdutoPatrocinado } from "@/components/cards/BannerProdutoPatrocinado";
import { chaveDoFeed, intercalar, montarBlocosDoFeed } from "@/utils/feed";
import { FaixaHome } from "./FaixaHome";
import { PainelSecaoHome } from "./PainelSecaoHome";
import { ProdutoCardHome } from "./ProdutoCardHome";
import { ServicoLinhaFeed } from "./ServicoLinhaFeed";

const BOTAO_TENTAR =
  "inline-flex min-h-[40px] items-center gap-1.5 rounded-pc-pill px-3 font-semibold text-pc-verde-700 hover:bg-pc-verde-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pc-verde-700";

const ICONE_DO_TITULO = { "Perto de você": MapPin, "Mais para você": Sparkles };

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

/**
 * Um bloco do feed, no ritmo do mockup: carrossel de produtos, banner patrocinado (se houver),
 * serviços em linha e o card de uma loja do trecho. Cada parte só aparece se tiver conteúdo.
 */
function BlocoDoFeed({ bloco, banner }) {
  return (
    <>
      {bloco.produtos.length > 0 && (
        <FaixaHome
          titulo={bloco.titulo}
          icone={ICONE_DO_TITULO[bloco.titulo]}
          faixa={{ itens: bloco.produtos, estado: "ok" }}
          larguraItem="w-40 sm:w-48"
          renderItem={(produto) => <ProdutoCardHome produto={produto} />}
        />
      )}
      {banner && (banner.tipo === "produto" ? <BannerProdutoPatrocinado produto={banner} /> : <BannerPatrocinado servico={banner} />)}
      {bloco.servicos.length > 0 && (
        <PainelSecaoHome titulo="Serviços para o seu pet" icone={Scissors}>
          <ul className="grid gap-2.5 lg:grid-cols-2">
            {bloco.servicos.map((servico) => (
              <li key={chaveDoFeed(servico)}>
                <ServicoLinhaFeed servico={servico} />
              </li>
            ))}
          </ul>
        </PainelSecaoHome>
      )}
      {bloco.loja && <LojaCard loja={bloco.loja} />}
    </>
  );
}

/**
 * Feed infinito abaixo das faixas da home: produtos e serviços em rodízio entre as lojas
 * (no máximo 1 item de cada loja por rodada; com localização, as mais perto primeiro),
 * organizado em blocos que se repetem (montarBlocosDoFeed). Cada patrocinado aparece uma vez,
 * um por bloco, revezando serviço e produto, na ordem da API (mais perto primeiro; sem localização, rodízio do dia), sem repetir.
 */
export function FeedHome() {
  const tituloId = useId();
  const feed = useFeedHome();
  const impulsionados = intercalar(useImpulsionados("servico"), useImpulsionados("produto"));
  const fimRef = useAoChegarNoFim(feed.estado === "ok" && feed.temMais && !feed.falhouMais, feed.carregarMais);

  if (feed.estado === "vazio") return null;

  const blocos = montarBlocosDoFeed(feed.itens);

  return (
    <section aria-labelledby={tituloId}>
      <h2 id={tituloId} className="mb-3 flex items-center gap-2 text-lg font-bold text-pc-texto md:text-xl">
        <Compass size={22} aria-hidden="true" className="shrink-0 text-pc-verde-700" />
        Para você explorar
      </h2>

      {feed.estado === "carregando" && (
        <div className="h-72 animate-pulse rounded-[22px] bg-pc-verde-100 motion-reduce:animate-none" aria-busy="true" aria-label="Carregando mais produtos e serviços" />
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
          <div className="space-y-4 sm:space-y-5">
            {blocos.map((bloco) => (
              <BlocoDoFeed
                key={bloco.chave}
                bloco={bloco}
                banner={impulsionados[bloco.indice] ?? null}
              />
            ))}
          </div>

          <div ref={fimRef} className="flex min-h-[3rem] items-center justify-center py-4 text-sm text-pc-texto-suave" aria-live="polite">
            {feed.carregandoMais && "Carregando mais..."}
            {feed.falhouMais && (
              <button type="button" onClick={feed.tentarMaisDeNovo} className={BOTAO_TENTAR}>
                <RotateCcw size={16} aria-hidden="true" /> Carregar mais
              </button>
            )}
            {/* O conteúdo acabou: "Ver mais" continua com os mesmos itens em outra ordem. */}
            {!feed.temMais && !feed.carregandoMais && !feed.falhouMais && (
              <button type="button" onClick={feed.recomecar} className={`${BOTAO_TENTAR} border border-pc-verde-700/30 bg-white px-5`}>
                Ver mais <ChevronDown size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
