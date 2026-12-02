import { useCallback, useEffect, useState } from "react";
import { listarMeusPedidos } from "@/services/homeService";

/**
 * Pedidos do cliente logado (a API devolve só os dele). estado: "carregando" | "pronto" | "erro".
 * marcarCancelado atualiza a lista depois de um cancelamento.
 */
export function useMeusPedidos() {
  const [pedidos, setPedidos] = useState([]);
  const [estado, setEstado] = useState("carregando");

  useEffect(() => {
    let ativo = true;
    listarMeusPedidos()
      .then((lista) => {
        if (!ativo) return;
        setPedidos(Array.isArray(lista) ? lista : []);
        setEstado("pronto");
      })
      .catch((erro) => {
        console.error("Erro ao carregar pedidos:", erro?.response?.status ?? erro?.message);
        if (ativo) setEstado("erro");
      });
    return () => {
      ativo = false;
    };
  }, []);

  const marcarCancelado = useCallback((id) => {
    setPedidos((atuais) => atuais.map((p) => (p.id === id ? { ...p, status: "cancelado" } : p)));
  }, []);

  return { pedidos, estado, marcarCancelado };
}
