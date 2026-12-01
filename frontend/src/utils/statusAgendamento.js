// Status de agendamento do backend (agendamentosController) com rótulo e cores do selo.
const STATUS = {
  aguardando_pagamento: { rotulo: "Aguardando pagamento", classe: "bg-amber-100 text-amber-800" },
  confirmado: { rotulo: "Confirmado", classe: "bg-sky-100 text-sky-800" },
  em_atendimento: { rotulo: "Em atendimento", classe: "bg-violet-100 text-violet-800" },
  concluido: { rotulo: "Concluído", classe: "bg-emerald-100 text-emerald-800" },
  cancelado_cliente: { rotulo: "Cancelado por você", classe: "bg-red-100 text-red-700" },
  cancelado_loja: { rotulo: "Cancelado pela loja", classe: "bg-red-100 text-red-700" },
};

export function statusAgendamento(status) {
  return STATUS[status] || { rotulo: String(status || "").replaceAll("_", " "), classe: "bg-gray-100 text-gray-700" };
}

/** Confirmado, mas o horário já passou: falta a loja concluir o atendimento. */
export function aguardandoConclusao(agendamento, agora = new Date()) {
  return agendamento.status === "confirmado" && new Date(agendamento.data_inicio) <= agora;
}
