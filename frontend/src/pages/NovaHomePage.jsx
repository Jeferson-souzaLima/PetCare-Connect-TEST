import { Footer } from "@/components/layout/Footer";
import { AtalhosCategorias } from "@/components/home/AtalhosCategorias";
import { CardsDestaque } from "@/components/home/CardsDestaque";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { HomeAside } from "@/components/home/HomeAside";
import { HomeHeader } from "@/components/home/HomeHeader";
import { BarraInferiorCliente } from "@/components/navigation/BarraInferiorCliente";
import { HomeSidebar } from "@/components/home/HomeSidebar";
import { SecoesConteudoHome } from "@/components/home/SecoesConteudoHome";
import { FeedHome } from "@/components/home/FeedHome";
import { useAuth } from "@/hooks/useAuth";
import { useResumoCliente } from "@/hooks/useResumoCliente";

/** Home do cliente e do visitante. A do lojista é o painel (PainelLojistaPage). */
export default function NovaHomePage() {
  const { usuario } = useAuth();
  const resumo = useResumoCliente();

  return (
    // Celular: espaço no fim da página = altura da barra inferior flutuante (~66 px), a distância
    // dela até a borda (12 px), uma folga e a safe-area; nada fica escondido atrás da barra.
    // O fundo do topo é verde no celular: enquanto a folha sobe, o que aparece atrás dela é o verde.
    <div className="min-h-screen bg-pc-fundo pb-[calc(7rem+env(safe-area-inset-bottom))] text-pc-texto max-md:bg-[linear-gradient(to_bottom,#0B5A24_0,#0B5A24_60vh,#F8F8F8_60vh)] md:pb-0">
      <a
        href="#conteudo-home"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-pc-pill focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-pc-verde-900 focus:shadow-pc-card"
      >
        Pular para o conteúdo
      </a>

      <HomeHeader recolhivel />

      {/* Celular: o verde do cabeçalho desce pelos lados do banner e se dissolve na cor do fundo;
          o conteúdo sobe ao abrir (sem animação com "reduzir movimento"). A partir de 768 px o
          layout é o de antes. */}
      <main
        id="conteudo-home"
        className="max-md:relative max-md:bg-[linear-gradient(to_bottom,#0B5A24_0,#0B5A24_7rem,#F8F8F8_16rem)] max-md:motion-safe:animate-pc-folha"
      >
        <h1 className="sr-only">PetCare Connect: produtos e serviços para o seu pet</h1>

        <div className="mx-auto flex max-w-pc-pagina gap-6 px-4 pb-6 pt-0 md:px-6 md:pb-10 md:pt-4">
          <HomeSidebar />

          <div className="min-w-0 flex-1 space-y-5">
            {/* Celular: moldura da cor do fundo a 8 px do banner (12 px a partir de 640), o mesmo espaço
                entre as categorias, com raio = raio do banner + esse espaço, para as curvas acompanharem. */}
            <div className="relative max-md:-mx-2 max-md:-mb-2 max-md:rounded-[24px] max-md:bg-pc-fundo max-md:p-2 sm:max-md:-mx-3 sm:max-md:-mb-3 sm:max-md:rounded-[28px] sm:max-md:p-3">
              <HeroCarousel />
            </div>
            <AtalhosCategorias />
            <CardsDestaque />
            <SecoesConteudoHome logado={Boolean(usuario)} />
            <FeedHome logado={Boolean(usuario)} />
          </div>

          <HomeAside resumo={resumo} logado={usuario?.tipo === "cliente"} />
        </div>

      </main>

      <Footer />
      <BarraInferiorCliente />
    </div>
  );
}
