import api from "./api";

/** Serviços ou produtos impulsionados agora (banners "Patrocinado"); com localização, os mais perto primeiro. */
export async function buscarImpulsionados({ tipo, latitude, longitude, semente }) {
  const params = { tipo };
  if (latitude != null && longitude != null) Object.assign(params, { latitude, longitude });
  if (semente) params.semente = semente;
  const { data } = await api.get("/impulsionamentos/vigentes", { params });
  return Array.isArray(data) ? data : [];
}

/** Lojista: planos à venda (7 e 30 dias). */
export async function listarPlanosImpulsionamento() {
  const { data } = await api.get("/impulsionamentos/planos");
  return Array.isArray(data) ? data : [];
}

/** Lojista: compras da loja, serviços ({ servico_id, ate }) e produtos ({ produto_id, ate }) impulsionados agora. */
export async function listarMeusImpulsionamentos() {
  const { data } = await api.get("/impulsionamentos/meus");
  return data;
}

/** Lojista: inicia a compra para um serviço ou produto (tipo: "servico" | "produto"); devolve o link de pagamento do Mercado Pago (checkout_url). */
export async function comprarImpulsionamento({ tipo, itemId, planoId }) {
  const { data } = await api.post("/impulsionamentos", { [`${tipo}_id`]: itemId, plano_id: planoId });
  return data;
}
