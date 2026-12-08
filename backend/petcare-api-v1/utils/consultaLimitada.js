/*
 * Consultas a serviços públicos de mapa (Nominatim, OSRM), que aceitam no máximo 1 por segundo
 * para o site todo: fila única por serviço e resultados recentes guardados em memória.
 */
const INTERVALO_MINIMO_MS = 1000;
const VALIDADE_MEMORIA_MS = 24 * 60 * 60 * 1000;
const MAXIMO_NA_MEMORIA = 500;

function esperarAte(instante) {
    const falta = instante - Date.now();
    if (falta <= 0) return Promise.resolve();
    // O timer pode disparar 1 ms antes do previsto: confere de novo antes de liberar.
    return new Promise((resolve) => setTimeout(resolve, falta)).then(() => esperarAte(instante));
}

/**
 * Cria a fila e a memória de um serviço. consultar(chave, buscar) devolve o resultado guardado
 * ou espera a vez e chama buscar(); erros sobem para quem chamou e não ficam guardados.
 * maximoNaFila: com mais consultas que isso esperando, recusa na hora (o chamador usa o plano B).
 */
function criarConsultaLimitada({ maximoNaFila = Infinity } = {}) {
    const memoria = new Map();
    let proximaLiberacao = 0;
    let fila = Promise.resolve();
    let esperando = 0;

    /**
     * O intervalo conta a partir do envio REAL da consulta anterior (e não do horário previsto):
     * se o servidor atrasar uma consulta, a seguinte espera o segundo inteiro.
     */
    async function aguardarVez() {
        if (esperando >= maximoNaFila) throw new Error('Fila de consultas cheia.');
        esperando += 1;
        const vez = fila.then(async () => {
            await esperarAte(proximaLiberacao);
            proximaLiberacao = Date.now() + INTERVALO_MINIMO_MS;
            esperando -= 1;
        });
        fila = vez;
        return vez;
    }

    function lerMemoria(chave) {
        const item = memoria.get(chave);
        if (!item) return undefined;
        if (item.expira < Date.now()) {
            memoria.delete(chave);
            return undefined;
        }
        return item.valor;
    }

    async function consultar(chave, buscar) {
        const guardado = lerMemoria(chave);
        if (guardado !== undefined) return guardado;

        await aguardarVez();
        const valor = await buscar();
        if (memoria.size >= MAXIMO_NA_MEMORIA) memoria.delete(memoria.keys().next().value);
        memoria.set(chave, { valor, expira: Date.now() + VALIDADE_MEMORIA_MS });
        return valor;
    }

    /** Esvazia a memória e libera a fila (usado nos testes). */
    function limpar() {
        memoria.clear();
        proximaLiberacao = 0;
    }

    return { consultar, limpar };
}

module.exports = { criarConsultaLimitada };
