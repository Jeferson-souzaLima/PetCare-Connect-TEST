import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, CalendarDays, ChevronRight, Coins, Package, Users } from "lucide-react";
import { formatarMoeda } from "@/utils/formatadores";
import { descreverVariacao } from "@/utils/painelLojista";

// destino: página aberta ao tocar no cartão. Ganhos não abre nada (o gráfico logo abaixo detalha);
// Novos Clientes também não, até existir a página de clientes.
// ganhos_mes: o que cai na conta da loja (sem comissão e tarifa) do dia 1º até hoje; os demais, últimos 30 dias.
// comparacao: com o que a variação é comparada (lida por leitores de tela).
const CARTOES = [
  {
    id: "ganhos_mes",
    titulo: "Ganhos",
    detalhe: "(mês atual)",
    icone: Coins,
    formatar: formatarMoeda,
    comparacao: "ao mesmo período do mês anterior",
  },
  { id: "agendamentos", titulo: "Agendamentos", icone: CalendarDays, destino: "/lojista/agenda" },
  { id: "pedidos", titulo: "Pedidos", icone: Package, destino: "/lojista/pedidos" },
  { id: "novos_clientes", titulo: "Novos Clientes", icone: Users },
];

const CARTAO = "relative flex items-center gap-2.5 rounded-pc-card bg-white p-3 shadow-pc-card sm:gap-4 sm:p-5";

const COR_TENDENCIA = { alta: "text-green-700", baixa: "text-red-700", estavel: "text-pc-texto-suave" };

function Variacao({ variacao, comparacao = "aos 30 dias anteriores" }) {
  const descricao = descreverVariacao(variacao);
  if (!descricao) return null;
  const Seta = descricao.tendencia === "baixa" ? ArrowDown : ArrowUp;

  return (
    <span className={`flex items-center gap-0.5 whitespace-nowrap text-sm font-semibold ${COR_TENDENCIA[descricao.tendencia]}`}>
      {descricao.tendencia !== "estavel" && <Seta aria-hidden="true" className="h-4 w-4" />}
      {descricao.texto}
      <span className="sr-only"> em relação {comparacao}</span>
    </span>
  );
}

/** Indicadores do painel (ganhos do mês e números dos últimos 30 dias), com a variação de cada um. */
export function CartoesIndicadores({ indicadores, carregando }) {
  return (
    <section aria-label="Indicadores da loja" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {CARTOES.map(({ id, titulo, detalhe, icone: Icone, formatar = String, destino, comparacao }) => {
        const indicador = indicadores?.[id];
        const conteudo = (
          <>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E2F2E4] sm:h-14 sm:w-14">
              <Icone aria-hidden="true" className="h-6 w-6 text-pc-verde-700 sm:h-7 sm:w-7" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="hyphens-auto text-sm text-pc-texto [overflow-wrap:anywhere] sm:text-base">
                {titulo} {detalhe && <span className="whitespace-nowrap text-xs text-pc-texto-suave">{detalhe}</span>}
              </h2>
              <div className={`mt-1 flex flex-wrap items-end justify-between gap-x-2 ${destino ? "pr-3 sm:pr-0" : ""}`}>
                <p className="whitespace-nowrap text-xl font-bold text-pc-texto sm:text-2xl 2xl:text-[26px]">
                  {carregando || !indicador ? "—" : formatar(indicador.atual)}
                </p>
                {!carregando && indicador && <Variacao variacao={indicador.variacao} comparacao={comparacao} />}
              </div>
            </div>
            {/* No celular a seta fica no canto, para não apertar o título; no computador, ao lado. */}
            {destino && (
              <ChevronRight
                aria-hidden="true"
                className="absolute bottom-2.5 right-2 h-4 w-4 text-pc-texto-suave sm:static sm:h-5 sm:w-5 sm:shrink-0"
              />
            )}
          </>
        );
        return destino ? (
          <Link
            key={id}
            to={destino}
            className={`${CARTAO} transition hover:bg-pc-verde-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-lima/60`}
          >
            {conteudo}
          </Link>
        ) : (
          <article key={id} className={CARTAO}>
            {conteudo}
          </article>
        );
      })}
    </section>
  );
}
