import { useCallback, useEffect, useRef, useState } from "react";
import { buscarFeed } from "@/services/feedService";
import { useLocalizacao } from "@/hooks/useLocalizacao";
import { juntarFeed, marcarVolta } from "@/utils/feed";

const POR_PAGINA = 20;
const SEMENTE_MAXIMA = 2147483647;
const INICIAL = { itens: [], pagina: 0, temMais: false, semente: null, volta: 0, estado: "carregando" };

/** Semente de uma nova volta: outra ordem, diferente da anterior. */
function novaSemente(anterior) {
  let semente;
  do semente = 1 + Math.floor(Math.random() * (SEMENTE_MAXIMA - 1));
  while (semente === anterior);
  return semente;
}

/**
 * Feed infinito da home. Recomeça quando a localização muda. estado: "carregando" | "ok" | "vazio" | "erro".
 * falhouMais: a página seguinte falhou (o que já apareceu continua na tela).
 * Quando o conteúdo acaba, recomecar() continua o feed com os mesmos itens em outra ordem (nova volta).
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
        setFeed({ ...INICIAL, itens: dados, pagina: 1, temMais: Boolean(temMais), semente, estado: dados.length ? "ok" : "vazio" });
      })
      .catch((erro) => {
        if (pedido !== pedidoRef.current) return;
        console.error("Erro ao carregar o feed:", erro?.response?.status ?? erro?.message);
        setFeed({ ...INICIAL, estado: "erro" });
      });
  }, [latitude, longitude, tentativa]);

  // Próxima página da volta atual ou, com novaVolta, a primeira página de uma nova volta.
  const buscarPagina = useCallback(
    async (novaVolta) => {
      if (carregandoMais || falhouMais || (!novaVolta && !feed.temMais)) return;
      const pedido = pedidoRef.current;
      const pagina = novaVolta ? 1 : feed.pagina + 1;
      const semente = novaVolta ? novaSemente(feed.semente) : feed.semente;
      const volta = novaVolta ? feed.volta + 1 : feed.volta;
      setCarregandoMais(true);
      try {
        const { dados, temMais } = await buscarFeed({ latitude, longitude, page: pagina, limit: POR_PAGINA, semente });
        if (pedido !== pedidoRef.current) return;
        setFeed((anterior) => ({
          ...anterior,
          itens: juntarFeed(anterior.itens, marcarVolta(dados ?? [], volta)),
          pagina,
          semente,
          volta,
          temMais: Boolean(temMais),
        }));
      } catch (erro) {
        console.error("Erro ao carregar mais do feed:", erro?.response?.status ?? erro?.message);
        if (pedido === pedidoRef.current) setFalhouMais(true);
      } finally {
        setCarregandoMais(false);
      }
    },
    [carregandoMais, falhouMais, feed.temMais, feed.pagina, feed.semente, feed.volta, latitude, longitude]
  );

  const carregarMais = useCallback(() => buscarPagina(false), [buscarPagina]);
  const recomecar = useCallback(() => buscarPagina(true), [buscarPagina]);

  const tentarDeNovo = useCallback(() => setTentativa((n) => n + 1), []);
  const tentarMaisDeNovo = useCallback(() => setFalhouMais(false), []);

  return { ...feed, carregandoMais, falhouMais, carregarMais, recomecar, tentarDeNovo, tentarMaisDeNovo };
}
