import { useCallback, useEffect, useState } from "react";
import { calcularFrete } from "@/services/freteService";
import { obterLocalizacaoAtual } from "@/utils/localizacao";

const INATIVO = { estado: "inativo", frete: 0, distanciaKm: null, estimada: false, precisao: null, mensagem: "" };
const SEM_PONTO = { endereco: null, coordenadas: null, buscando: false, erro: "" };

/**
 * Frete da entrega (carrinho) ou da busca e entrega (agendamento), calculado pela API pela rota de
 * carro até o endereço (já normalizado, ou null). Recalcula quando a loja ou o endereço mudam.
 * estado: "inativo" | "sem_endereco" | "calculando" | "ok" | "nao_localizado" | "erro" (mensagem da API).
 * Sem a rua no mapa, usarLocalizacaoAtual() manda a posição do aparelho; ela vale só para esse endereço.
 */
export function useFreteEntrega({ lojaId, ativo, endereco }) {
  const [calculo, setCalculo] = useState(INATIVO);
  const [ponto, setPonto] = useState(SEM_PONTO);
  const [tentativa, setTentativa] = useState(0);
  const doEndereco = ponto.endereco === endereco ? ponto : SEM_PONTO;
  const pontoConfirmado = doEndereco.coordenadas;

  useEffect(() => {
    if (!ativo || !lojaId) {
      setCalculo(INATIVO);
      return undefined;
    }
    if (!endereco) {
      setCalculo({ ...INATIVO, estado: "sem_endereco" });
      return undefined;
    }

    let atual = true;
    setCalculo({ ...INATIVO, estado: "calculando" });
    calcularFrete({ lojaId, endereco, pontoConfirmado })
      .then((resultado) => {
        if (atual) setCalculo({ ...INATIVO, ...resultado, estado: "ok" });
      })
      .catch((erro) => {
        if (!atual) return;
        console.error("Erro ao calcular o frete:", erro?.response?.status ?? erro?.message);
        setCalculo({
          ...INATIVO,
          // Com uma posição recusada, a pessoa ainda pode tentar de novo no local certo.
          estado: erro?.response?.status === 422 || pontoConfirmado ? "nao_localizado" : "erro",
          mensagem: erro?.response?.data?.mensagem || "Não foi possível calcular o frete agora.",
        });
      });
    return () => {
      atual = false;
    };
  }, [ativo, lojaId, endereco, pontoConfirmado, tentativa]);

  async function usarLocalizacaoAtual() {
    setPonto({ ...SEM_PONTO, endereco, buscando: true });
    try {
      const coordenadas = await obterLocalizacaoAtual();
      setPonto({ ...SEM_PONTO, endereco, coordenadas });
    } catch (erro) {
      console.error("Erro ao obter a localização:", erro?.code ?? erro?.message);
      setPonto({ ...SEM_PONTO, endereco, erro: "Não conseguimos sua localização. Confira se ela está ligada e permitida no navegador." });
    }
  }

  const recalcular = useCallback(() => setTentativa((n) => n + 1), []);

  return {
    ...calculo,
    pronto: calculo.estado === "ok",
    pontoConfirmado,
    buscandoPonto: doEndereco.buscando,
    erroPonto: doEndereco.erro,
    usarLocalizacaoAtual,
    recalcular,
  };
}
