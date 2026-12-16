const produtosModel = require('../Models/produtosModel');
const servicosModel = require('../Models/servicosModel');
const importacao = require('../Services/importacaoCatalogoService');
const { responderErroDoServico } = require('../utils/erroInterno');

/*
 * Importação do catálogo por planilha (lojista): baixar o modelo, conferir o arquivo
 * (prévia, nada é gravado) e importar (o mesmo arquivo é conferido de novo e as linhas
 * prontas são gravadas num INSERT só). A loja vem sempre do login.
 */
const TIPOS = {
    produtos: {
        arquivo: 'modelo-produtos-petcare.xlsx',
        modelo: importacao.modeloDeProdutos,
        analisar: importacao.analisarProdutos,
        gravar: (prontos, lojaId, cb) => produtosModel.criarVarios(prontos.map(({ produto }) => ({ ...produto, loja_id: lojaId })), cb),
        repetido: 'Algum SKU da planilha acabou de ser usado em outro produto da sua loja. Confira a planilha de novo.',
        nenhum: 'Nenhum produto pronto para importar. Corrija os problemas e envie de novo.'
    },
    servicos: {
        arquivo: 'modelo-servicos-petcare.xlsx',
        modelo: importacao.modeloDeServicos,
        analisar: importacao.analisarServicos,
        gravar: (prontos, lojaId, cb) => servicosModel.criarVarios(prontos.map(({ servico }) => ({ ...servico, loja_id: lojaId })), cb),
        repetido: 'Não foi possível importar: dados repetidos. Confira a planilha de novo.',
        nenhum: 'Nenhum serviço pronto para importar. Corrija os problemas e envie de novo.'
    }
};

const contexto = (tipo, acao) => `importacaoCatalogoController.${acao}(${tipo})`;

/** Resumo para a tela: só onde está cada item e o nome (o resto fica no servidor). */
const resumo = ({ prontos, problemas, avisos }, chave) => ({
    prontos: prontos.map((item) => ({ aba: item.aba, linha: item.linha, nome: item[chave].nome })),
    problemas,
    avisos
});

function exigirLoja(req, res) {
    if (req.usuario.loja_id) return true;
    res.status(403).json({ mensagem: 'Loja não identificada.' });
    return false;
}

exports.modelo = (tipo) => async (req, res) => {
    if (!exigirLoja(req, res)) return undefined;
    try {
        const arquivo = await TIPOS[tipo].modelo();
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${TIPOS[tipo].arquivo}"`);
        return res.send(Buffer.from(arquivo));
    } catch (erro) {
        return responderErroDoServico(res, erro, contexto(tipo, 'modelo'), 'Não foi possível gerar a planilha modelo.');
    }
};

exports.previa = (tipo) => async (req, res) => {
    if (!exigirLoja(req, res)) return undefined;
    try {
        const analise = await TIPOS[tipo].analisar(req.file.buffer, req.usuario.loja_id);
        return res.json(resumo(analise, tipo === 'produtos' ? 'produto' : 'servico'));
    } catch (erro) {
        return responderErroDoServico(res, erro, contexto(tipo, 'previa'), 'Não foi possível conferir a planilha.');
    }
};

exports.importar = (tipo) => async (req, res) => {
    if (!exigirLoja(req, res)) return undefined;
    const config = TIPOS[tipo];
    let analise;
    try {
        analise = await config.analisar(req.file.buffer, req.usuario.loja_id);
    } catch (erro) {
        return responderErroDoServico(res, erro, contexto(tipo, 'importar'), 'Não foi possível conferir a planilha.');
    }
    if (analise.prontos.length === 0) return res.status(400).json({ mensagem: config.nenhum });

    return config.gravar(analise.prontos, req.usuario.loja_id, (erro) => {
        if (erro?.code === 'ER_DUP_ENTRY') return res.status(409).json({ mensagem: config.repetido });
        if (erro) return responderErroDoServico(res, erro, contexto(tipo, 'importar'), 'Não foi possível importar a planilha.');
        return res.status(201).json({ criados: analise.prontos.length, problemas: analise.problemas.length });
    });
};
