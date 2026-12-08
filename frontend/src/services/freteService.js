import api from "./api";

/**
 * Calcula o frete da loja até o endereço de entrega, pela rota de carro.
 * pontoConfirmado: posição do aparelho, só para endereços que o mapa não acha.
 * Retorna { frete, distanciaKm, estimada, precisao: "numero" | "rua" | "bairro" | "confirmado" }.
 */
export async function calcularFrete({ lojaId, endereco, pontoConfirmado }) {
  const { data } = await api.post("/pedidos/calcular-frete", {
    loja_id: lojaId,
    endereco,
    ...(pontoConfirmado && { ponto_confirmado: pontoConfirmado }),
  });

  return {
    frete: Number(data.frete || 0),
    distanciaKm: data.distancia_km != null ? Number(data.distancia_km) : null,
    estimada: data.estimada === true,
    precisao: data.precisao ?? null,
  };
}
