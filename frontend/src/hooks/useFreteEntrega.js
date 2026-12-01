import { useEffect, useState } from "react";
import { calcularFrete } from "@/services/freteService";
import { useLocalizacao } from "@/hooks/useLocalizacao";
import { localDoFrete } from "@/utils/frete";

const INATIVO = { estado: "inativo", frete: 0, distanciaKm: null, mensagem: "" };

/**
 * Frete da entrega (carrinho) ou da busca e entrega (agendamento), calculado pela API para o
 * local de localDoFrete (o do app ou o da conta). Recalcula quando a loja ou o local mudam.
 * estado: "inativo" | "sem_local" | "calculando" | "ok" | "erro" (mensagem da API).
 */
export function useFreteEntrega({ lojaId, ativo, coordenadasConta }) {
  const { localizacao } = useLocalizacao();
  const local = localDoFrete(localizacao, coordenadasConta);
  const latitude = local?.latitude ?? null;
  const longitude = local?.longitude ?? null;
  const [calculo, setCalculo] = useState(INATIVO);

  useEffect(() => {
    if (!ativo || !lojaId) {
      setCalculo(INATIVO);
      return undefined;
    }
    if (latitude == null || longitude == null) {
      setCalculo({ ...INATIVO, estado: "sem_local" });
      return undefined;
    }

    let atual = true;
    setCalculo({ ...INATIVO, estado: "calculando" });
    calcularFrete({ lojaId, latitude, longitude })
      .then(({ frete, distanciaKm }) => {
        if (atual) setCalculo({ estado: "ok", frete, distanciaKm, mensagem: "" });
      })
      .catch((erro) => {
        if (!atual) return;
        console.error("Erro ao calcular o frete:", erro?.response?.status ?? erro?.message);
        setCalculo({ ...INATIVO, estado: "erro", mensagem: erro?.response?.data?.mensagem || "Não foi possível calcular o frete agora." });
      });
    return () => {
      atual = false;
    };
  }, [ativo, lojaId, latitude, longitude]);

  return { ...calculo, local, pronto: calculo.estado === "ok" };
}
