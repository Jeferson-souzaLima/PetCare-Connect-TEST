/*
 * Datas no horário das lojas (Brasília), o mesmo do banco (Config/fuso.js).
 * O fuso é explícito aqui para o resultado não depender do processo.
 */
const { FUSO: FUSO_DAS_LOJAS } = require('../Config/fuso');

const formatador = new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO_DAS_LOJAS,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
});

/** Data ('AAAA-MM-DD') e data e hora ('AAAA-MM-DD HH:MM:SS') de agora no horário das lojas. */
function agoraNoHorarioDasLojas(agora = new Date()) {
    const partes = Object.fromEntries(formatador.formatToParts(agora).map(({ type, value }) => [type, value]));
    const data = `${partes.year}-${partes.month}-${partes.day}`;
    return { data, dataHora: `${data} ${partes.hour}:${partes.minute}:${partes.second}` };
}

/** Soma dias a uma data 'AAAA-MM-DD' (dias pode ser negativo). */
function adicionarDias(data, dias) {
    const resultado = new Date(`${data}T00:00:00Z`);
    resultado.setUTCDate(resultado.getUTCDate() + dias);
    return resultado.toISOString().slice(0, 10);
}

/**
 * Mês até a data (do dia 1º até `data`) e o mesmo trecho do mês anterior, para comparar.
 * Se o mês anterior for mais curto, o trecho anterior termina no último dia dele.
 */
function mesAteADataEAnterior(data) {
    const [ano, mes, dia] = data.split('-').map(Number);
    const inicioAnterior = new Date(Date.UTC(ano, mes - 2, 1));
    const ultimoDiaAnterior = new Date(Date.UTC(ano, mes - 1, 0)).getUTCDate();
    const fimAnterior = new Date(Date.UTC(ano, mes - 2, Math.min(dia, ultimoDiaAnterior)));
    return {
        atual: { inicio: `${data.slice(0, 7)}-01`, fim: data },
        anterior: { inicio: inicioAnterior.toISOString().slice(0, 10), fim: fimAnterior.toISOString().slice(0, 10) }
    };
}

module.exports = { agoraNoHorarioDasLojas, adicionarDias, mesAteADataEAnterior };
