// Regras das etapas da compra (carrinho) e do agendamento, sem React. Testadas em etapasCompra.test.js.
// Cada função devolve, por etapa, o que falta para seguir ("" quando a etapa está completa).

export const ETAPAS_CARRINHO = ["Itens", "Entrega", "Contato", "Revisão"];
export const ETAPAS_AGENDAMENTO = ["Pet", "Data e horário", "Transporte", "Revisão"];

/** O que falta no valor da entrega (frete: resultado de useFreteEntrega). */
export function pendenciaDoFrete(frete) {
  if (frete.pronto) return "";
  if (frete.estado === "calculando") return "Aguarde o cálculo do valor da entrega.";
  if (frete.estado === "sem_endereco") return "Informe e confirme o endereço para calcular o valor da entrega.";
  return frete.mensagem || "Não foi possível calcular o valor da entrega. Confira o endereço.";
}

export function pendenciasCarrinho({ itens, modalidade, frete, contato }) {
  return [
    itens.length ? "" : "Seu carrinho está vazio.",
    modalidade === "entrega" ? pendenciaDoFrete(frete) : modalidade === "retirada" ? "" : "Escolha como você quer receber.",
    !contato.nome.trim() ? "Informe seu nome para contato." : !contato.telefone.trim() ? "Informe seu telefone para contato." : "",
    "",
  ];
}

export function pendenciasAgendamento({ pet, data, hora, transporte, frete }) {
  return [
    pet ? "" : "Escolha o pet que vai ser atendido.",
    !data ? "Escolha a data do atendimento, a partir de hoje." : !hora ? "Escolha um dos horários disponíveis." : "",
    transporte === "com" ? pendenciaDoFrete(frete) : transporte === "sem" ? "" : "Escolha como seu pet vai chegar ao atendimento.",
    "",
  ];
}

/** Primeira etapa antes de `ate` que ainda tem pendência, ou -1. */
export function primeiraPendente(pendencias, ate = pendencias.length) {
  return pendencias.slice(0, ate).findIndex(Boolean);
}
