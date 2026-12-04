import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

/** Classes da barra flutuante: desce e some quando `oculta`, com transição. */
export const classesBarraFlutuante = (oculta) =>
  `transition-[transform,opacity] duration-300 motion-reduce:transition-none ${
    oculta ? "pointer-events-none translate-y-[calc(100%+2rem)] opacity-0" : ""
  }`;

/**
 * true quando a pessoa rolou a página e o rodapé (o último <footer>) já aparece na tela.
 * Serve para esconder a barra flutuante sobre o rodapé. Sem rolagem (página curta)
 * fica false, para a navegação continuar à mão.
 */
export function useRodapeNaTela() {
  const { pathname } = useLocation();
  const [naTela, setNaTela] = useState(false);

  useEffect(() => {
    let quadro = 0;
    function avaliar() {
      quadro = 0;
      const rodapes = document.querySelectorAll("footer");
      const rodape = rodapes[rodapes.length - 1];
      const visivel = Boolean(rodape) && window.scrollY > 0 && rodape.getBoundingClientRect().top < window.innerHeight;
      setNaTela(visivel);
    }
    function agendar() {
      if (!quadro) quadro = requestAnimationFrame(avaliar);
    }

    avaliar();
    window.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar);
    return () => {
      window.removeEventListener("scroll", agendar);
      window.removeEventListener("resize", agendar);
      cancelAnimationFrame(quadro);
    };
  }, [pathname]);

  return naTela;
}
