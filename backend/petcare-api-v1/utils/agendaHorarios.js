/*
 * Regras de horário da agenda, usadas tanto na lista de horários livres
 * quanto na criação do agendamento, para que as duas digam a mesma coisa.
 * Horários chegam como "HH:MM" ou "HH:MM:SS" (coluna TIME do MySQL).
 */

const LIMITES_CONFIG = {
    capacidade_por_horario: [1, 50],
    dias_limite_agendamento: [1, 365],
    intervalo_minutos: [5, 240]
};

/** "08:30" ou "08:30:00" -> 510 (minutos desde 00:00). */
function minutosDoDia(hora) {
    const [h, m] = String(hora).split(':').map(Number);
    return h * 60 + m;
}

/** 510 -> "08:30". */
function horaDeMinutos(minutos) {
    const h = String(Math.floor(minutos / 60)).padStart(2, '0');
    const m = String(minutos % 60).padStart(2, '0');
    return `${h}:${m}`;
}

/** "AAAA-MM-DD" que existe no calendário (recusa 2026-02-30, 2026-12-32...). */
function dataValida(data) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data))) return false;
    const [ano, mes, dia] = data.split('-').map(Number);
    const d = new Date(Date.UTC(ano, mes - 1, dia));
    return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

/** Expediente do dia: inteiro na loja 24 horas; senão, o cadastro do dia (ou null se não atende). */
function expedienteDoDia(config, disponibilidade) {
    if (Number(config.trabalha_24h) === 1) return { hora_inicio: '00:00', hora_fim: '24:00' };
    return disponibilidade?.[0] || null;
}

/*
 * O atendimento que começa em inicioMin e dura duracaoMin cabe no expediente?
 * Precisa começar na grade (início do expediente + múltiplos do intervalo),
 * terminar até o fim do expediente e não encostar no intervalo de almoço.
 */
function cabeNoExpediente(expediente, intervaloMinutos, inicioMin, duracaoMin) {
    const abre = minutosDoDia(expediente.hora_inicio);
    const fecha = minutosDoDia(expediente.hora_fim);
    const fimMin = inicioMin + duracaoMin;

    if (inicioMin < abre || fimMin > fecha) return false;
    if ((inicioMin - abre) % intervaloMinutos !== 0) return false;

    if (expediente.intervalo_inicio && expediente.intervalo_fim) {
        const pausa = minutosDoDia(expediente.intervalo_inicio);
        const volta = minutosDoDia(expediente.intervalo_fim);
        if (inicioMin < volta && fimMin > pausa) return false;
    }
    return true;
}

/** Registros (agendamentos ou bloqueios) que se sobrepõem a [inicio, fim). */
function sobrepostos(registros, inicio, fim) {
    return registros.filter((r) => new Date(r.data_inicio) < fim && new Date(r.data_fim) > inicio);
}

/**
 * Valida e normaliza a configuração da agenda enviada pelo lojista.
 * Retorna { dados } ou { erro } com a mensagem para o usuário.
 */
function validarConfigAgenda(corpo) {
    const dados = {};
    for (const [campo, [min, max]] of Object.entries(LIMITES_CONFIG)) {
        const valor = Number(corpo?.[campo]);
        if (!Number.isInteger(valor) || valor < min || valor > max) {
            return { erro: `${campo} deve ser um número inteiro entre ${min} e ${max}.` };
        }
        dados[campo] = valor;
    }
    const vinteQuatro = corpo?.trabalha_24h;
    if (![true, false, 0, 1, '0', '1', undefined, null].includes(vinteQuatro)) {
        return { erro: 'trabalha_24h deve ser verdadeiro ou falso.' };
    }
    dados.trabalha_24h = [true, 1, '1'].includes(vinteQuatro) ? 1 : 0;
    return { dados };
}

module.exports = {
    minutosDoDia,
    horaDeMinutos,
    dataValida,
    expedienteDoDia,
    cabeNoExpediente,
    sobrepostos,
    validarConfigAgenda
};
