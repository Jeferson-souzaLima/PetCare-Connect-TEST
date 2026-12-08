import { useEffect, useState } from "react";
import { buscarImpulsionados } from "@/services/impulsionamentoService";
import { useLocalizacao } from "@/hooks/useLocalizacao";

/**
 * Serviços ou produtos (tipo: "servico" | "produto") impulsionados para os banners "Patrocinado" (o mais perto primeiro, com localização).
 * Se a busca falhar, a página segue sem banners: o erro fica só no console.
 */
export function useImpulsionados(tipo) {
  const { localizacao } = useLocalizacao();
  const latitude = localizacao?.latitude ?? null;
  const longitude = localizacao?.longitude ?? null;
  const [impulsionados, setImpulsionados] = useState([]);

  useEffect(() => {
    let vivo = true;
    buscarImpulsionados({ tipo, latitude, longitude })
      .then((lista) => vivo && setImpulsionados(lista))
      .catch((erro) => console.error("Erro ao carregar patrocinados:", erro?.response?.status ?? erro?.message));
    return () => {
      vivo = false;
    };
  }, [tipo, latitude, longitude]);

  return impulsionados;
}
