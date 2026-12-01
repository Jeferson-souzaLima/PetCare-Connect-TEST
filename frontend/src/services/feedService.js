import api from "./api";

/**
 * Uma página do feed da home (produtos e serviços em rodízio entre as lojas, por proximidade).
 * Na primeira página, sem semente, a API usa a do dia e a devolve; as próximas páginas a reenviam
 * para a ordem não mudar no meio da rolagem.
 */
export async function buscarFeed({ latitude, longitude, page = 1, limit = 20, semente }) {
  const params = { page, limit };
  if (latitude != null && longitude != null) Object.assign(params, { latitude, longitude });
  if (semente) params.semente = semente;
  const { data } = await api.get("/feed", { params });
  return data;
}
