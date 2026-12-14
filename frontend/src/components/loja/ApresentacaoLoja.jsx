import { useState } from "react";
import { ArrowLeft, MapPin } from "lucide-react";
import { getMediaUrl, IMAGEM_PADRAO_LOJA } from "@/services/mediaUrl";
import { textoSemMarkdown } from "@/utils/formatadores";

// Patinhas claras sobre o verde da capa (desenho próprio, leve, sem arquivo).
const PATA = (x, y, giro) =>
  `<g transform="translate(${x} ${y}) rotate(${giro})" fill="white"><ellipse cx="0" cy="8" rx="9" ry="7.5"/><circle cx="-9" cy="-4" r="3.6"/><circle cx="-3.5" cy="-9.5" r="3.6"/><circle cx="3.5" cy="-9.5" r="3.6"/><circle cx="9" cy="-4" r="3.6"/></g>`;
const PADRAO_PATAS = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120">${PATA(28, 34, -20)}${PATA(88, 92, 18)}</svg>`
)}")`;

/**
 * Topo da página da loja, como no mockup: capa verde com patinhas e, à direita, a foto da loja
 * (capa) se houver; ondas ligando ao cabeçalho e ao fundo; "Voltar" sobre a capa; logo em cartão
 * branco, nome, cidade e a frase de apresentação (início da descrição).
 */
export function ApresentacaoLoja({ loja, aoVoltar }) {
  const [capaFalhou, setCapaFalhou] = useState(false);
  const capa = capaFalhou ? "" : getMediaUrl(loja.capa);
  const cidade = [loja.cidade, loja.uf].filter(Boolean).join(" - ");
  const frase = loja.descricao ? textoSemMarkdown(loja.descricao) : "";

  return (
    <section className="relative">
      <div className="relative h-32 overflow-hidden bg-gradient-to-b from-[#2E7A3A] to-[#5FA567] sm:h-48 md:h-60">
        <div aria-hidden="true" className="absolute inset-0 opacity-[0.14]" style={{ backgroundImage: PADRAO_PATAS, backgroundSize: "120px 120px" }} />
        {capa && (
          <img
            src={capa}
            alt={`Foto da loja ${loja.nome_fantasia}`}
            onError={() => setCapaFalhou(true)}
            className="absolute inset-y-0 right-0 h-full w-[72%] object-cover [mask-image:linear-gradient(to_right,transparent,black_32%)] md:w-[60%]"
          />
        )}
        {/* Onda do cabeçalho verde descendo sobre a capa. */}
        <svg aria-hidden="true" viewBox="0 0 400 40" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-6 w-full sm:h-8">
          <path d="M0 0H400V10C340 34 290 6 220 18C150 30 90 4 0 22Z" fill="#0B5A24" />
        </svg>
        {/* Onda do fundo da página subindo na capa. */}
        <svg aria-hidden="true" viewBox="0 0 400 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <path d="M0 100V56C90 54 190 40 255 54C315 67 350 96 400 98V100Z" fill="#F8F8F8" />
        </svg>
      </div>

      <button
        type="button"
        onClick={aoVoltar}
        aria-label="Voltar"
        className="absolute left-4 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-pc-verde-900 shadow-md backdrop-blur hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-lima/70 sm:top-6 md:left-6"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="relative mx-auto -mt-[4.25rem] flex max-w-7xl items-start gap-4 px-4 sm:-mt-28 md:-mt-36 md:px-6">
        <span className="flex h-[5.5rem] w-[5.5rem] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-2 shadow-pc-card sm:h-32 sm:w-32 sm:rounded-3xl">
          <img src={getMediaUrl(loja.imagem, IMAGEM_PADRAO_LOJA)} alt={`Logo da ${loja.nome_fantasia}`} className="h-full w-full object-contain" />
        </span>
        <div className="min-w-0 flex-1 pt-9 sm:pt-14">
          <h1 className="text-xl font-bold leading-tight text-pc-texto sm:text-3xl">{loja.nome_fantasia}</h1>
          {cidade && (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-pc-texto-suave sm:text-base">
              <MapPin className="h-4 w-4 shrink-0 text-pc-verde-700" aria-hidden="true" />
              {cidade}
            </p>
          )}
        </div>
      </div>

      {frase && (
        <p className="relative mx-auto mt-2 line-clamp-2 max-w-7xl pl-[7.5rem] pr-4 text-sm italic text-pc-texto sm:pl-[10rem] md:pl-[10.5rem] md:pr-6">{frase}</p>
      )}
    </section>
  );
}
