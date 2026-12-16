import petService from "@/services/petService";
import { useBuscaUnica } from "./useBuscaUnica";

const buscarOpcoes = () => petService.opcoes().then(({ data }) => data);

/**
 * Espécies (com as raças de cada uma) e fases de vida do cadastro de pets (GET /pets/opcoes).
 * Devolve { opcoes, erro }: opcoes fica null enquanto carrega ou se falhar.
 */
export function useOpcoesPet() {
  const { dados, erro } = useBuscaUnica("as opções de pet", buscarOpcoes);
  return { opcoes: dados, erro };
}
