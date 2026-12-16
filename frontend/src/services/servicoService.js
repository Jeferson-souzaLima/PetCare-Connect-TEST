import { API_URL } from "@/services/apiUrl";
import axios from "axios";
import api from "@/services/api";

export async function buscarServicos(page = 1, limit = 20, filtros = {}) {
  const response = await axios.get(`${API_URL}/servicos`, { params: { page, limit, ...filtros } });
  return response.data;
}

/** Foto própria do serviço (do lojista logado). Sem ela, o site mostra a logo da loja. */
export async function enviarFotoServico(servicoId, imagem) {
  const formData = new FormData();
  formData.append("imagem", imagem);
  const response = await api.post(`/servicos/${servicoId}/imagem`, formData);
  return response.data;
}

export async function removerFotoServico(servicoId) {
  const response = await api.delete(`/servicos/${servicoId}/imagem`);
  return response.data;
}

/** Campos da ficha técnica de serviço: { campos }. */
export async function buscarFichaTecnicaServico() {
  const response = await axios.get(`${API_URL}/servicos/ficha-tecnica`);
  return response.data;
}
