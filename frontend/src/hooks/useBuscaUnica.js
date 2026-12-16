import { useEffect, useState } from "react";

// Uma busca por visita para cada chave (dados que mudam raramente, como listas de opções).
// Em caso de erro, a próxima tela que pedir tenta de novo.
const pedidos = new Map();

function buscarUmaVez(chave, buscar) {
  if (!pedidos.has(chave)) {
    pedidos.set(
      chave,
      buscar().catch((erro) => {
        pedidos.delete(chave);
        throw erro;
      })
    );
  }
  return pedidos.get(chave);
}

/**
 * Resultado de `buscar` (uma vez por visita para a mesma chave).
 * Devolve { dados, erro }: dados fica null enquanto carrega ou se falhar.
 */
export function useBuscaUnica(chave, buscar) {
  const [estado, setEstado] = useState({ dados: null, erro: false });

  useEffect(() => {
    let ativo = true;
    buscarUmaVez(chave, buscar)
      .then((dados) => ativo && setEstado({ dados, erro: false }))
      .catch((erro) => {
        console.error(`Erro ao carregar ${chave}:`, erro?.response?.status ?? erro?.message);
        if (ativo) setEstado({ dados: null, erro: true });
      });
    return () => {
      ativo = false;
    };
    // `buscar` é sempre a mesma função para a mesma chave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  return estado;
}
