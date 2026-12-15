import { useEffect, useState } from "react";
import { buscarCategoriasProduto } from "@/services/produtoService";

// Uma busca por visita: as categorias mudam raramente. Em caso de erro, a próxima tela tenta de novo.
let pedido = null;

function buscarCategorias() {
  if (!pedido) {
    pedido = buscarCategoriasProduto().catch((erro) => {
      pedido = null;
      throw erro;
    });
  }
  return pedido;
}

/**
 * Categorias de produto (GET /produtos/categorias), na ordem da grade da home.
 * Devolve { categorias, erro }: categorias fica null enquanto carrega ou se falhar.
 */
export function useCategoriasProduto() {
  const [estado, setEstado] = useState({ categorias: null, erro: false });

  useEffect(() => {
    let ativo = true;
    buscarCategorias()
      .then((categorias) => ativo && setEstado({ categorias, erro: false }))
      .catch((erro) => {
        console.error("Erro ao carregar as categorias de produto:", erro?.response?.status ?? erro?.message);
        if (ativo) setEstado({ categorias: null, erro: true });
      });
    return () => {
      ativo = false;
    };
  }, []);

  return estado;
}
