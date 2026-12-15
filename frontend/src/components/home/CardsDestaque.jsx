import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarHeart } from "lucide-react";
import { ImagemSite } from "@/components/ui/ImagemSite";
import { urlMidiaSite } from "@/utils/home";

/** Pino de mapa cheio, com o círculo branco no meio (como no mockup). */
function PinoCheio({ className }) {
  return (
    <svg viewBox="0 0 24 32" aria-hidden="true" className={className}>
      <path d="M12 0C5.4 0 0 5.2 0 11.7 0 20.4 12 32 12 32s12-11.6 12-20.3C24 5.2 18.6 0 12 0Z" fill="currentColor" />
      <circle cx="12" cy="11.5" r="4.5" fill="white" />
    </svg>
  );
}

// A imagem é decorativa (alt vazio): o texto do card já diz o que ele faz.
// "\n": quebra de linha do mockup no celular (a partir do sm, o texto corre numa linha).
const CARDS = [
  {
    titulo: "Agende\nServiços",
    texto: "Banho · Tosa · Vet · Vacinas · Exames",
    destino: "/servicos",
    imagem: "site/home/agende-servicos",
    fundo: "bg-pc-pessego",
    corTitulo: "text-[#7A3A12]",
  },
  {
    titulo: "Lojas perto\nde você",
    texto: "Veja as opções\nna sua região.",
    destino: "/lojas",
    fundo: "bg-pc-verde-100",
    corTitulo: "text-pc-verde-900",
  },
];

/**
 * Card compacto, como no mockup: imagem (ou o pino) à esquerda, título e texto, seta à direita,
 * tudo numa linha. Sem VITE_MEDIA_URL ou com erro no arquivo, a imagem dá lugar ao ícone.
 */
function CardDestaque({ titulo, texto, destino, imagem, fundo, corTitulo }) {
  const [falhou, setFalhou] = useState(false);
  const celular = imagem && urlMidiaSite(`${imagem}-celular.webp`);
  const comImagem = Boolean(celular) && !falhou;

  return (
    <Link
      to={destino}
      className={`flex min-h-[76px] items-center gap-1.5 overflow-hidden rounded-pc-card px-2 py-2 shadow-pc-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40 sm:min-h-[104px] sm:gap-3 sm:px-4 ${fundo}`}
    >
      {comImagem ? (
        <ImagemSite
          celular={celular}
          desktop={urlMidiaSite(`${imagem}-desktop.webp`)}
          larguras={[160, 256]}
          sizes="(min-width: 640px) 96px, 56px"
          alt=""
          aoFalhar={() => setFalhou(true)}
          className="-mb-2 -ml-1 h-auto max-h-[72px] w-12 shrink-0 self-end object-contain object-bottom sm:-mb-4 sm:max-h-28 sm:w-24"
        />
      ) : imagem ? (
        <CalendarHeart size={28} aria-hidden="true" className="shrink-0 text-pc-verde-700" />
      ) : (
        <PinoCheio className="h-8 w-6 shrink-0 text-pc-verde-700 sm:h-10 sm:w-8" />
      )}
      <span className="min-w-0 flex-1">
        <span className={`block whitespace-pre-line text-[15px] font-bold leading-tight sm:whitespace-normal sm:text-lg ${corTitulo}`}>{titulo}</span>
        <span className="mt-0.5 block whitespace-pre-line text-[10px] leading-snug text-pc-texto-suave sm:whitespace-normal sm:text-sm">{texto}</span>
      </span>
      <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pc-verde-700 text-white sm:h-9 sm:w-9">
        <ArrowRight size={18} />
      </span>
    </Link>
  );
}

export function CardsDestaque() {
  return (
    <div className="grid grid-cols-2 gap-3">
      {CARDS.map((card) => (
        <CardDestaque key={card.titulo} {...card} />
      ))}
    </div>
  );
}
