import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const SETA =
  "hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-sm hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5617] sm:flex";

/**
 * Opções em uma linha com rolagem lateral (dedo no celular; setas no computador). Mantém à vista
 * a opção marcada (aria-pressed="true"); `marcado` muda quando ela muda.
 */
export function FaixaRolavel({ rotulo, marcado, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const faixa = ref.current;
    const item = faixa?.querySelector('[aria-pressed="true"]');
    if (!item) return;
    const fora = item.offsetLeft < faixa.scrollLeft || item.offsetLeft + item.offsetWidth > faixa.scrollLeft + faixa.clientWidth;
    if (fora) faixa.scrollLeft = item.offsetLeft - (faixa.clientWidth - item.offsetWidth) / 2;
  }, [marcado]);

  const rolar = (sentido) => ref.current?.scrollBy({ left: sentido * ref.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => rolar(-1)} aria-label={`${rotulo}: ver anteriores`} className={SETA}>
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <div
        ref={ref}
        role="group"
        aria-label={rotulo}
        className="relative -mx-5 flex min-w-0 flex-1 snap-x gap-2 overflow-x-auto scroll-px-5 px-5 pb-2 pt-0.5 [scrollbar-width:none] sm:mx-0 sm:scroll-px-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      <button type="button" onClick={() => rolar(1)} aria-label={`${rotulo}: ver próximos`} className={SETA}>
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
