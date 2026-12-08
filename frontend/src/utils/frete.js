// Regras do frete (sem React), testadas em frete.test.js. O valor cobrado é sempre calculado pela API.

/** Como a loja cobra a entrega, a partir dos valores salvos: "gratis" | "fixo" | "distancia". */
export function modoDoFrete({ taxa_entrega_fixa, taxa_entrega_por_km }) {
  if (Number(taxa_entrega_por_km) > 0) return "distancia";
  if (Number(taxa_entrega_fixa) > 0) return "fixo";
  return "gratis";
}

/** Valores a salvar para cada modo: "fixo" zera o valor por km; "gratis" zera os dois. */
export function valoresDoModo(modo, { taxa_entrega_fixa, taxa_entrega_por_km }) {
  if (modo === "gratis") return { taxa_entrega_fixa: 0, taxa_entrega_por_km: 0 };
  if (modo === "fixo") return { taxa_entrega_fixa, taxa_entrega_por_km: 0 };
  return { taxa_entrega_fixa, taxa_entrega_por_km };
}

/** Quanto o cliente pagaria a `km` da loja (mesma conta da API), ou null se estiver fora do raio. */
export function simularFrete({ taxa_entrega_fixa, taxa_entrega_por_km, raio_entrega_km }, km) {
  if (km > Number(raio_entrega_km)) return null;
  return Number((Number(taxa_entrega_fixa || 0) + km * Number(taxa_entrega_por_km || 0)).toFixed(2));
}

/** Distâncias de exemplo para o simulador do lojista: até 3 dentro do raio, mais uma fora dele. */
export function distanciasDeExemplo(raio) {
  const limite = Number(raio);
  if (!Number.isFinite(limite) || limite <= 0) return [];
  const dentro = [1, 3, 5, 10, 20, 50].filter((km) => km < limite).slice(-3);
  return [...new Set([...dentro, limite])].concat(Math.ceil(limite + 1));
}
