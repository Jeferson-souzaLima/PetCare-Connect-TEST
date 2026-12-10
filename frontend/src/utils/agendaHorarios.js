// Escolha de dia e horário do agendamento, sem React. Testada em agendaHorarios.test.js.

/** Dias mostrados na faixa: cobre o limite de antecedência que as lojas usam (30 dias). */
export const DIAS_NA_FAIXA = 30;

const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Os próximos dias a partir de hoje ('AAAA-MM-DD'): { iso, semana ("Hoje", "Amanhã", "Sex"), dia, mes }. */
export function diasParaEscolher(hoje, quantidade = DIAS_NA_FAIXA) {
  return Array.from({ length: quantidade }, (_, indice) => {
    const data = new Date(`${hoje}T12:00:00Z`);
    data.setUTCDate(data.getUTCDate() + indice);
    const semana = indice === 0 ? "Hoje" : indice === 1 ? "Amanhã" : SEMANA[data.getUTCDay()];
    return { iso: data.toISOString().slice(0, 10), semana, dia: data.getUTCDate(), mes: MESES[data.getUTCMonth()] };
  });
}

/** Períodos do dia, na ordem; `ate` é exclusivo ("HH:MM"). */
export const PERIODOS = [
  { id: "madrugada", nome: "Madrugada", ate: "06:00" },
  { id: "manha", nome: "Manhã", ate: "12:00" },
  { id: "tarde", nome: "Tarde", ate: "18:00" },
  { id: "noite", nome: "Noite", ate: "24:00" },
];

export function periodoDoHorario(horario) {
  return PERIODOS.find((periodo) => horario < periodo.ate).id;
}

/** Horários ("HH:MM", em ordem) separados por período; só os períodos que têm horário. */
export function agruparPorPeriodo(horarios) {
  return PERIODOS.map((periodo) => ({ ...periodo, horarios: horarios.filter((h) => periodoDoHorario(h) === periodo.id) })).filter(
    (periodo) => periodo.horarios.length > 0
  );
}

/**
 * Período aberto: o escolhido, se ainda existir; senão o do horário marcado; senão o primeiro com horários.
 * grupos: resultado de agruparPorPeriodo.
 */
export function periodoAberto(grupos, escolhido, hora) {
  const existe = (id) => grupos.some((grupo) => grupo.id === id);
  if (escolhido && existe(escolhido)) return escolhido;
  if (hora && existe(periodoDoHorario(hora))) return periodoDoHorario(hora);
  return grupos[0]?.id ?? null;
}
