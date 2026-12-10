import { useEffect, useRef, useState } from "react";
import { primeiraPendente } from "@/utils/etapasCompra";

/**
 * Etapas da compra e do agendamento. pendencias: o que falta em cada etapa (utils/etapasCompra).
 * Só avança com a etapa completa; volta para qualquer etapa já feita. Ao trocar de etapa, leva a tela
 * e o foco para o topo (topoRef). pendenteAntes: etapa já feita que voltou a ter pendência, ou -1.
 */
export function useEtapas(pendencias) {
  const [atual, setAtual] = useState(0);
  const [mostrarAviso, setMostrarAviso] = useState(false);
  const topoRef = useRef(null);
  const primeiraVez = useRef(true);

  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    topoRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    topoRef.current?.focus({ preventScroll: true });
  }, [atual]);

  function continuar() {
    if (pendencias[atual]) {
      setMostrarAviso(true);
      return;
    }
    setMostrarAviso(false);
    setAtual((etapa) => Math.min(etapa + 1, pendencias.length - 1));
  }

  function irPara(etapa) {
    if (etapa < 0 || etapa >= atual) return;
    setMostrarAviso(false);
    setAtual(etapa);
  }

  return {
    atual,
    ultima: atual === pendencias.length - 1,
    aviso: mostrarAviso ? pendencias[atual] : "",
    pendenteAntes: primeiraPendente(pendencias, atual),
    continuar,
    voltar: () => irPara(atual - 1),
    irPara,
    topoRef,
  };
}
