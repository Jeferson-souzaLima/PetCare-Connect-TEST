import api from "@/services/api";

// Importação do catálogo por planilha (lojista). tipo: "produtos" ou "servicos".

/** Baixa a planilha modelo e oferece o arquivo para salvar. */
export async function baixarModelo(tipo) {
  const response = await api.get(`/${tipo}/importacao/modelo`, { responseType: "blob" });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `modelo-${tipo}-petcare.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const comArquivo = (arquivo) => {
  const formData = new FormData();
  formData.append("planilha", arquivo);
  return formData;
};

/** Confere a planilha sem gravar nada: { prontos, problemas, avisos }. */
export async function conferirPlanilha(tipo, arquivo) {
  const response = await api.post(`/${tipo}/importacao/previa`, comArquivo(arquivo));
  return response.data;
}

/** Importa as linhas prontas da planilha: { criados, problemas }. */
export async function importarPlanilha(tipo, arquivo) {
  const response = await api.post(`/${tipo}/importacao`, comArquivo(arquivo));
  return response.data;
}
