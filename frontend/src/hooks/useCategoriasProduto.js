import { buscarCategoriasProduto } from "@/services/produtoService";
import { useBuscaUnica } from "./useBuscaUnica";

/**
 * Categorias de produto (GET /produtos/categorias), na ordem da grade da home.
 * Devolve { categorias, erro }: categorias fica null enquanto carrega ou se falhar.
 */
export function useCategoriasProduto() {
  const { dados, erro } = useBuscaUnica("as categorias de produto", buscarCategoriasProduto);
  return { categorias: dados, erro };
}
