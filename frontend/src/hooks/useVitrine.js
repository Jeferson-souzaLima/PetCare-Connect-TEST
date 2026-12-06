import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Uma vitrine da home: { itens, estado: "carregando" | "ok" | "vazio" | "erro", tentarDeNovo }.
 * buscar: função que devolve a lista; chave: quando muda, busca de novo (ex.: a localização).
 */
export function useVitrine(buscar, chave = "") {
  const buscarRef = useRef(buscar);
  buscarRef.current = buscar;
  const [vitrine, setVitrine] = useState({ itens: [], estado: "carregando" });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let vivo = true;
    setVitrine({ itens: [], estado: "carregando" });
    buscarRef
      .current()
      .then((itens) => vivo && setVitrine({ itens, estado: itens.length ? "ok" : "vazio" }))
      .catch((erro) => {
        console.error("Erro ao carregar vitrine da home:", erro?.response?.status ?? erro?.message);
        if (vivo) setVitrine({ itens: [], estado: "erro" });
      });
    return () => {
      vivo = false;
    };
  }, [chave, tentativa]);

  const tentarDeNovo = useCallback(() => setTentativa((n) => n + 1), []);
  return { ...vitrine, tentarDeNovo };
}
