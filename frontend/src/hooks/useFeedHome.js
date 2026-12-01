import { useCallback, useEffect, useRef, useState } from "react";
import { buscarFeed } from "@/services/feedService";
import { useLocalizacao } from "@/hooks/useLocalizacao";
import { juntarFeed } from "@/utils/feed";

const POR_PAGINA = 20;
const INICIAL = { itens: [], pagina: 0, temMais: false, semente: null, estado: "carregando" };

/**
 * Feed infinito da home. Recomeça quando a localização muda. estado: "carregando" | "ok" | "vazio" | "erro".
 * falhouMais: a página seguinte falhou (o que já apareceu continua na tela).
 */
export function useFeedHome() {
  const { localizacao } = useLocalizacao();
  const latitude = localizacao?.latitude ?? null;
  const longitude = localizacao?.longitude ?? null;
  const [feed, setFeed] = useState(INICIAL);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [falhouMais, setFalhouMais] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const pedidoRef = useRef(0);

  useEffect(() => {
    const pedido = ++pedidoRef.current;
    setFeed(INICIAL);
    setFalhouMais(false);
    buscarFeed({ latitude, longitude, page: 1, limit: POR_PAGINA })
      .then(({ dados = [], temMais, semente }) => {
        if (pedido !== pedidoRef.current) return;
        setFeed({ itens: dados, pagina: 1, temMais: Boolean(temMais), semente, estado: dados.length ? "ok" : "vazio" });
      })
      .catch((erro) => {
        if (pedido !== pedidoRef.current) return;
        console.error("Erro ao carregar o feed:", erro?.response?.status ?? erro?.message);
        setFeed({ ...INICIAL, estado: "erro" });
      });
  }, [latitude, longitude, tentativa]);

  const carregarMais = useCallback(async () => {
    if (carregandoMais || falhouMais || !feed.temMais) return;
    const pedido = pedidoRef.current;
    const pagina = feed.pagina + 1;
    setCarregandoMais(true);
    try {
      const { dados, temMais } = await buscarFeed({ latitude, longitude, page: pagina, limit: POR_PAGINA, semente: feed.semente });
      if (pedido !== pedidoRef.current) return;
      setFeed((anterior) => ({ ...anterior, itens: juntarFeed(anterior.itens, dados), pagina, temMais: Boolean(temMais) }));
    } catch (erro) {
      console.error("Erro ao carregar mais do feed:", erro?.response?.status ?? erro?.message);
      if (pedido === pedidoRef.current) setFalhouMais(true);
    } finally {
      setCarregandoMais(false);
    }
  }, [carregandoMais, falhouMais, feed.temMais, feed.pagina, feed.semente, latitude, longitude]);

  const tentarDeNovo = useCallback(() => setTentativa((n) => n + 1), []);
  const tentarMaisDeNovo = useCallback(() => setFalhouMais(false), []);

  return { ...feed, carregandoMais, falhouMais, carregarMais, tentarDeNovo, tentarMaisDeNovo };
}
