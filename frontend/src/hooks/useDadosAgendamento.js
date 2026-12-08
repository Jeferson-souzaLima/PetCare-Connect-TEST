import { API_URL } from "@/services/apiUrl";
import { useCallback, useEffect, useState } from "react";

/**
 * Carrega o que a tela de agendamento precisa: loja, serviço e pets do cliente.
 */
export function useDadosAgendamento(lojaId, servicoId) {
  const [loja, setLoja] = useState(null);
  const [servico, setServico] = useState(null);
  const [pets, setPets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(null);

  const carregarPets = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/pets`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      const data = await res.json();

      setPets(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Erro ao carregar pets:", error);
      setPets([]);
    }
  }, []);

  useEffect(() => {
    let ativo = true;

    async function carregarDados() {
      try {
        setLoading(true);
        setErro(null);

        const [lojaResponse, servicoResponse] = await Promise.all([
          fetch(`${API_URL}/lojas/${lojaId}`),
          fetch(`${API_URL}/servicos/${servicoId}`),
        ]);

        if (!lojaResponse.ok) {
          throw new Error("Não foi possível carregar a loja.");
        }

        if (!servicoResponse.ok) {
          throw new Error("Não foi possível carregar o serviço.");
        }

        const lojaData = await lojaResponse.json();
        const servicoData = await servicoResponse.json();

        if (!ativo) return;

        setLoja(lojaData);
        setServico(servicoData);

        await carregarPets();
      } catch (error) {
        if (ativo) {
          setErro(
            error.message || "Erro ao carregar os dados do agendamento."
          );
        }
      } finally {
        if (ativo) {
          setLoading(false);
        }
      }
    }

    carregarDados();

    return () => {
      ativo = false;
    };
  }, [lojaId, servicoId, carregarPets]);

  return {
    loja,
    servico,
    pets,
    carregarPets,
    loading,
    erro,
    setErro,
  };
}
