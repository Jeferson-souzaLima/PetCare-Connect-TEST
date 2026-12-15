import { CalendarCheck, Scissors, Star, Store, TrendingUp } from "lucide-react";
import { LojaCard } from "@/components/cards/LojaCard";
import { useConteudoHome } from "@/hooks/useConteudoHome";
import { useLocalizacao } from "@/hooks/useLocalizacao";
import { useVitrine } from "@/hooks/useVitrine";
import { buscarDestaquesSemana, buscarMaisAgendados, buscarMaisPedidos } from "@/services/vitrineService";
import { FaixaHome } from "./FaixaHome";
import { OfertasEspeciais } from "./OfertasEspeciais";
import { ProdutoCardHome } from "./ProdutoCardHome";
import { ServicoLinhaFeed } from "./ServicoLinhaFeed";

const CARD_PRODUTO = { larguraItem: "w-40 sm:w-48", alturaEsqueleto: "h-60" };
const CARD_SERVICO = { larguraItem: "w-80 max-w-[85vw]", alturaEsqueleto: "h-24" };

/**
 * Seções da home, entre os cards de destaque e o feed. Destaques da Semana vem primeiro, para
 * aparecer produto logo na primeira tela (como no mockup). Vitrines (fundo verde, cada uma com regra
 * real): Destaques da Semana, Ofertas Especiais, Mais pedidos e Mais agendados; as duas últimas
 * só aparecem quando há vendas/agendamentos no período. Comuns: Lojas e Serviços disponíveis.
 */
export function SecoesConteudoHome() {
  const { lojas, servicos, tentarDeNovo } = useConteudoHome();
  const { localizacao } = useLocalizacao();
  const latitude = localizacao?.latitude ?? null;
  const longitude = localizacao?.longitude ?? null;
  const destaques = useVitrine(() => buscarDestaquesSemana({ latitude, longitude }), `${latitude},${longitude}`);
  const maisPedidos = useVitrine(buscarMaisPedidos);
  const maisAgendados = useVitrine(buscarMaisAgendados);

  return (
    <>
      <FaixaHome
        titulo="Destaques da Semana"
        destaque
        icone={Star}
        verMais="/produtos"
        faixa={destaques}
        {...CARD_PRODUTO}
        vazio="Ainda não há produtos para mostrar."
        aoTentarDeNovo={destaques.tentarDeNovo}
        renderItem={(produto) => <ProdutoCardHome produto={produto} />}
      />
      <FaixaHome
        titulo={lojas.perto ? "Lojas perto de você" : "Lojas parceiras"}
        icone={Store}
        verMais="/lojas"
        faixa={lojas}
        larguraItem="w-[22rem] max-w-[86vw]"
        alturaEsqueleto="h-24"
        vazio="Ainda não há lojas para mostrar."
        aoTentarDeNovo={tentarDeNovo}
        renderItem={(loja) => <LojaCard loja={loja} className="h-full" />}
      />
      <OfertasEspeciais />
      {maisPedidos.estado === "ok" && (
        <FaixaHome
          titulo="Mais pedidos"
          destaque
          icone={TrendingUp}
          verMais="/produtos"
          faixa={maisPedidos}
          {...CARD_PRODUTO}
          renderItem={(produto) => <ProdutoCardHome produto={produto} />}
        />
      )}
      <FaixaHome
        titulo={servicos.perto ? "Serviços perto de você" : "Serviços disponíveis"}
        icone={Scissors}
        verMais="/servicos"
        faixa={servicos}
        {...CARD_SERVICO}
        vazio="Ainda não há serviços para mostrar."
        aoTentarDeNovo={tentarDeNovo}
        renderItem={(servico) => <ServicoLinhaFeed servico={servico} />}
      />
      {maisAgendados.estado === "ok" && (
        <FaixaHome
          titulo="Mais agendados"
          destaque
          icone={CalendarCheck}
          verMais="/servicos"
          faixa={maisAgendados}
          {...CARD_SERVICO}
          renderItem={(servico) => <ServicoLinhaFeed servico={servico} />}
        />
      )}
    </>
  );
}
