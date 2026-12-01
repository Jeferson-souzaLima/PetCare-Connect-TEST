import { useEffect, useState } from "react";
import api from "@/services/api";

/**
 * Se a loja faz entrega (ativada e localizada no mapa), pelos dados públicos da loja.
 * Enquanto carrega, ou se a consulta falhar, considera que sim: a API recusa a entrega se não fizer.
 */
export function useEntregaDaLoja(lojaId) {
  const [entrega, setEntrega] = useState({ lojaId: null, disponivel: true });

  useEffect(() => {
    if (!lojaId) return undefined;
    let vivo = true;
    api
      .get(`/lojas/${encodeURIComponent(lojaId)}`)
      .then(({ data }) => {
        if (vivo) setEntrega({ lojaId, disponivel: Boolean(Number(data?.entrega_ativa)) });
      })
      .catch((erro) => console.error("Erro ao verificar a entrega da loja:", erro?.response?.status ?? erro?.message));
    return () => {
      vivo = false;
    };
  }, [lojaId]);

  return entrega.lojaId === lojaId ? entrega.disponivel : true;
}
