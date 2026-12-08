import { useEffect, useState } from "react";
import { listarMeusImpulsionamentos } from "@/services/impulsionamentoService";

/**
 * Lojista: impulsionados, a data de fim por item ({ [id]: "2026-12-20T10:00:00" }), e aVenda, se
 * dá para comprar (quem decide é o servidor; até lá, "Em breve"). tipo: "servico" | "produto".
 */
export function useMeusImpulsionamentos(tipo) {
  const [estado, setEstado] = useState({ impulsionados: {}, aVenda: false });

  useEffect(() => {
    let vivo = true;
    listarMeusImpulsionamentos()
      .then((dados) => {
        if (!vivo) return;
        const itens = dados?.[`${tipo}s_impulsionados`] ?? [];
        setEstado({ impulsionados: Object.fromEntries(itens.map((item) => [item[`${tipo}_id`], item.ate])), aVenda: dados?.a_venda === true });
      })
      .catch((erro) => console.error("Erro ao carregar impulsionamentos:", erro?.response?.status ?? erro?.message));
    return () => {
      vivo = false;
    };
  }, [tipo]);

  return estado;
}
