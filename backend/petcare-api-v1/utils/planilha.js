/*
 * Leitura segura de planilhas .xlsx (importação do catálogo): valor de cada célula sem
 * executar fórmulas, números no jeito brasileiro e o tamanho descompactado do arquivo
 * (um .xlsx é um zip; um arquivo pequeno pode se expandir em gigabytes na memória).
 */

const JSZip = require('jszip');

/** Texto sem acentos, minúsculo e com espaços simples (para comparar títulos e opções). */
function normalizar(texto) {
    return String(texto ?? '')
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Valor da célula do exceljs: fórmula vale o resultado que o Excel salvou (nada é executado);
 * texto formatado e link viram texto; vazio vira null.
 */
function valorDaCelula(celula) {
    let valor = celula?.value ?? null;
    if (valor instanceof Date) return valor.toISOString().slice(0, 10);
    if (valor && typeof valor === 'object') {
        if ('result' in valor) valor = valor.result ?? null;
        else if (Array.isArray(valor.richText)) valor = valor.richText.map((parte) => parte.text).join('');
        else if ('text' in valor) valor = valor.text;
        else valor = null;
    }
    if (typeof valor === 'string') {
        const texto = valor.trim();
        return texto === '' ? null : texto;
    }
    return valor;
}

/**
 * Número digitado como na planilha brasileira ("129,90", "1.299,90", "R$ 15") ou com ponto
 * ("15.3"). O que não for número volta como veio, para a validação explicar o problema.
 */
function numeroDaPlanilha(valor) {
    if (typeof valor !== 'string') return valor;
    const texto = valor.replace(/R\$|\s/g, '');
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(texto)) return Number(texto.replace(/\./g, '').replace(',', '.'));
    if (/^\d+(,\d+)?$/.test(texto)) return Number(texto.replace(',', '.'));
    if (/^\d+\.\d+$/.test(texto)) return Number(texto);
    return valor;
}

const LIGACAO_DE_NOTA = /<Relationship\b[^>]*Type="[^"]*\/(?:comments|vmlDrawing)"[^>]*\/>/g;
const LIGACOES_DA_ABA = /^xl\/worksheets\/_rels\/[^/]+\.rels$/;

/**
 * Tira das abas as ligações das notas (comentários das células): a importação não lê notas, e o
 * exceljs não abre notas ligadas por caminho absoluto, como gravam o openpyxl e as ferramentas
 * que preenchem planilhas por script. Sem notas, devolve o próprio buffer.
 */
async function semNotas(buffer) {
    const zip = await JSZip.loadAsync(buffer);
    let mudou = false;
    for (const nome of Object.keys(zip.files).filter((n) => LIGACOES_DA_ABA.test(n))) {
        const xml = await zip.file(nome).async('string');
        const limpo = xml.replace(LIGACAO_DE_NOTA, '');
        if (limpo !== xml) {
            zip.file(nome, limpo);
            mudou = true;
        }
    }
    return mudou ? zip.generateAsync({ type: 'nodebuffer' }) : buffer;
}

const ASSINATURA_FIM = 0x06054b50;
const ASSINATURA_ARQUIVO = 0x02014b50;

/**
 * Soma dos tamanhos descompactados declarados no diretório central do zip, ou null se o
 * arquivo não for um zip que dê para conferir (inclusive ZIP64, que um .xlsx pequeno não usa).
 */
function tamanhoDescompactado(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 22) return null;
    const limite = Math.max(0, buffer.length - 22 - 0xffff);
    for (let i = buffer.length - 22; i >= limite; i -= 1) {
        if (buffer.readUInt32LE(i) !== ASSINATURA_FIM) continue;
        const arquivos = buffer.readUInt16LE(i + 10);
        let posicao = buffer.readUInt32LE(i + 16);
        if (arquivos === 0xffff || posicao >= buffer.length) return null;
        let soma = 0;
        for (let n = 0; n < arquivos; n += 1) {
            if (posicao + 46 > buffer.length || buffer.readUInt32LE(posicao) !== ASSINATURA_ARQUIVO) return null;
            const tamanho = buffer.readUInt32LE(posicao + 24);
            if (tamanho === 0xffffffff) return null;
            soma += tamanho;
            posicao += 46 + buffer.readUInt16LE(posicao + 28) + buffer.readUInt16LE(posicao + 30) + buffer.readUInt16LE(posicao + 32);
        }
        return soma;
    }
    return null;
}

module.exports = { normalizar, valorDaCelula, numeroDaPlanilha, tamanhoDescompactado, semNotas };
