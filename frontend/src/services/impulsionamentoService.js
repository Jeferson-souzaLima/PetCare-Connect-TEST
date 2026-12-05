import api from "./api";

/** Serviços impulsionados agora (banners "Patrocinado"); com localização, os mais perto primeiro. */
export async function buscarImpulsionados({ latitude, longitude, semente } = {}) {
  const params = {};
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

/** Lojista: compras da loja e os serviços impulsionados agora ({ servico_id, ate }). */
export async function listarMeusImpulsionamentos() {
  const { data } = await api.get("/impulsionamentos/meus");
  return data;
}

/** Lojista: inicia a compra; devolve o link de pagamento do Mercado Pago (checkout_url). */
export async function comprarImpulsionamento({ servicoId, planoId }) {
  const { data } = await api.post("/impulsionamentos", { servico_id: servicoId, plano_id: planoId });
  return data;
}
