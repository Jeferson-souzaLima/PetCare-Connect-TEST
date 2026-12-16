import { buscarFichaTecnicaProduto } from "@/services/produtoService";
import { buscarFichaTecnicaServico } from "@/services/servicoService";
import { useBuscaUnica } from "./useBuscaUnica";

/**
 * Campos da ficha técnica, vindos da API (a lista fica só lá).
 * Produto: { unidades, especies, porCategoria }; serviço: { campos }.
 * Devolve { config, erro }: config fica null enquanto carrega ou se falhar.
 */
export function useFichaTecnicaProduto() {
  const { dados, erro } = useBuscaUnica("a ficha técnica de produto", buscarFichaTecnicaProduto);
  return { config: dados, erro };
}

export function useFichaTecnicaServico() {
  const { dados, erro } = useBuscaUnica("a ficha técnica de serviço", buscarFichaTecnicaServico);
  return { config: dados, erro };
}
