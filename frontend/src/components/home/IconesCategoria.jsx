import { Bone, BriefcaseMedical, PillBottle, ShoppingBag, Sofa, Tag, Volleyball } from "lucide-react";

// Ícones no mesmo traço do lucide (24×24, linha 2) para o que ele não tem: dente e "mais categorias".
function Svg({ children, size = 24, strokeWidth = 2, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {children}
    </svg>
  );
}

function Dente(props) {
  return (
    <Svg {...props}>
      <path d="M7 3c-2.2 0-4 1.8-4 4.2 0 2.3.9 3.6 1.5 5.3.7 2 1 4.4 1.6 6.6.4 1.5 2.4 1.6 2.9.1l1-3.2c.3-1 1.7-1 2 0l1 3.2c.5 1.5 2.5 1.4 2.9-.1.6-2.2.9-4.6 1.6-6.6.6-1.7 1.5-3 1.5-5.3C21 4.8 19.2 3 17 3c-1.9 0-3 1-5 1S8.9 3 7 3Z" />
    </Svg>
  );
}

/** "Mais categorias": quatro círculos, como no mockup. */
export function IconeMaisCategorias(props) {
  return (
    <Svg {...props}>
      <circle cx="7" cy="7" r="3" />
      <circle cx="17" cy="7" r="3" />
      <circle cx="7" cy="17" r="3" />
      <circle cx="17" cy="17" r="3" />
    </Svg>
  );
}

/** Ícone de cada categoria (pelo slug do banco), como no mockup; categoria nova usa a etiqueta. */
const ICONES = {
  racoes: ShoppingBag,
  petiscos: Bone,
  "higiene-beleza": PillBottle,
  "saude-veterinaria": BriefcaseMedical,
  brinquedos: Volleyball,
  "conforto-bem-estar": Sofa,
  "higiene-bucal": Dente,
};

export function IconeCategoria({ slug, ...props }) {
  const Icone = ICONES[slug] ?? Tag;
  return <Icone aria-hidden="true" {...props} />;
}
