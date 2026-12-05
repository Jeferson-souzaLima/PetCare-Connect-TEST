// Slides do banner da home. Imagens no R2 em banners/home/ (ver spec, seção 7):
// versão mobile 3:2 (1125×750) e desktop 1440×525. Os banners de imagem são só visuais (sem clique).
// Slide em texto (fundo verde e dois botões): só aparece quando nenhum banner de imagem
// carrega (sem VITE_MEDIA_URL ou com erro em todos), para o topo da home nunca ficar vazio.
export const SLIDE_RESERVA = {
  id: "principal",
  tipo: "html",
  chip: "PetCare Connect",
  titulo: "Produtos e serviços para o seu pet,",
  destaque: "no mesmo lugar!",
  texto: "Compre o que seu pet precisa e agende serviços com as melhores lojas da sua região.",
  acoes: [
    { rotulo: "Comprar Produtos", destino: "/produtos", principal: true },
    { rotulo: "Agendar Serviços", destino: "/servicos", principal: false },
  ],
};

export const SLIDES_HOME = [
  {
    id: "banho-tosa",
    tipo: "imagem",
    arquivo: { mobile: "banho-tosa-mobile.webp", desktop: "banho-tosa-desktop.webp" },
    alt: "Banho e tosa sem fila: agende pelo PetCare Connect.",
  },
  {
    id: "racao",
    tipo: "imagem",
    arquivo: { mobile: "racao-mobile.webp", desktop: "racao-desktop.webp" },
    alt: "Ração e petiscos perto de você: ver produtos.",
  },
  {
    id: "vacinas",
    tipo: "imagem",
    arquivo: { mobile: "vacinas-mobile.webp", desktop: "vacinas-desktop.webp" },
    alt: "Vacinas em dia, pet feliz: encontre clínicas e agende a consulta.",
  },
  {
    id: "vender",
    tipo: "imagem",
    arquivo: { mobile: "vender-mobile.webp", desktop: "vender-desktop.webp" },
    alt: "Tem um pet shop? Venda no PetCare Connect: cadastre sua loja grátis.",
  },
  {
    id: "promo-1",
    externo: true, // arquivo só existe no R2: o slide aparece apenas com VITE_MEDIA_URL
    tipo: "imagem",
    arquivo: { mobile: "promo-1-mobile.webp", desktop: "promo-1-desktop.webp" },
    alt: "Lançamento exclusivo: nova linha Animalife, nutrição avançada para o seu pet.",
  },
  {
    id: "promo-2",
    externo: true, // arquivo só existe no R2: o slide aparece apenas com VITE_MEDIA_URL
    tipo: "imagem",
    arquivo: { mobile: "promo-2-mobile.webp", desktop: "promo-2-desktop.webp" },
    alt: "Produtos para quem faz parte da família: encontre tudo o que seu pet precisa em um só lugar.",
  },
  {
    id: "promo-3",
    externo: true, // arquivo só existe no R2: o slide aparece apenas com VITE_MEDIA_URL
    tipo: "imagem",
    arquivo: { mobile: "promo-3-mobile.webp", desktop: "promo-3-desktop.webp" },
    alt: "Felicity Prime: nutrição completa para seu melhor amigo, ingredientes selecionados e alta digestibilidade.",
  },
  {
    id: "promo-4",
    externo: true, // arquivo só existe no R2: o slide aparece apenas com VITE_MEDIA_URL
    tipo: "imagem",
    arquivo: { mobile: "promo-4-mobile.webp", desktop: "promo-4-desktop.webp" },
    alt: "Novidades para o seu pet: produtos selecionados para mais conforto, diversão e bem-estar.",
  },
];

export const INTERVALO_SLIDES_MS = 6000;
