import api from "./api";

/** Destaques da Semana: mais vendidos em 7 dias, completados em rodízio entre as lojas (mais perto primeiro). */
export async function buscarDestaquesSemana({ latitude, longitude } = {}) {
  const params = latitude != null && longitude != null ? { latitude, longitude } : {};
  const { data } = await api.get("/vitrines/destaques-semana", { params });
  return Array.isArray(data) ? data : [];
}

/** Mais pedidos: produtos com vendas nos últimos 30 dias. */
export async function buscarMaisPedidos() {
  const { data } = await api.get("/vitrines/mais-pedidos");
  return Array.isArray(data) ? data : [];
}

/** Mais agendados: serviços com agendamentos nos últimos 30 dias. */
export async function buscarMaisAgendados() {
  const { data } = await api.get("/vitrines/mais-agendados");
  return Array.isArray(data) ? data : [];
}
