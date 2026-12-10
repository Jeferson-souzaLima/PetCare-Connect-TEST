const produtosModel = require('../Models/produtosModel');
const r2Storage = require('./r2Storage');
const { enviarImagem, removerImagem } = require('../utils/imagens');
const { registrarErroInterno } = require('../utils/erroInterno');
const { consultar } = require('../utils/transacao');

/*
 * Envio de imagens do catálogo (produtos, logo e capa da loja, foto do serviço), usado pelo lojista
 * e pelo administrador. Quem chama já validou quem pode alterar o registro.
 */

const erroComStatus = (status, mensagem) => Object.assign(new Error(mensagem), { status });

const salvarImagens = (imagens) => new Promise((resolve, reject) => {
    produtosModel.saveImagens(imagens, (erro, resultado) => (erro ? reject(erro) : resolve(resultado)));
});

async function removerObjetosR2(objetos) {
    const resultados = await Promise.allSettled(objetos.map(({ key }) => r2Storage.deleteByKey(key)));
    resultados.forEach((resultado) => {
        if (resultado.status === 'rejected') {
            console.error('Falha ao remover objeto de imagem do R2:', resultado.reason?.name || 'R2_DELETE_ERROR');
        }
    });
}

/**
 * Envia as imagens ao R2 e grava no produto. Tudo ou nada: se um envio ou o
 * banco falhar, os arquivos já enviados são apagados.
 * A primeira imagem de um produto sem imagens vira a principal (produtosModel).
 */
async function adicionarImagensAoProduto(produtoId, arquivos) {
    if (!arquivos?.length) throw erroComStatus(400, 'Nenhuma imagem enviada.');

    const envios = await Promise.allSettled(arquivos.map((arquivo) => r2Storage.upload(arquivo)));
    const enviados = envios.filter((envio) => envio.status === 'fulfilled').map((envio) => envio.value);
    const falha = envios.find((envio) => envio.status === 'rejected');

    if (falha) {
        await removerObjetosR2(enviados);
        if (falha.reason?.code === 'INVALID_IMAGE_CONTENT') throw erroComStatus(400, falha.reason.message);
        console.error('Falha no upload de imagem de produto:', falha.reason?.name || 'R2_UPLOAD_ERROR');
        throw erroComStatus(500, 'Não foi possível enviar as imagens.');
    }

    const imagens = enviados.map((objeto) => ({ produto_id: produtoId, caminho: objeto.url }));

    try {
        await salvarImagens(imagens);
    } catch (erro) {
        await removerObjetosR2(enviados);
        registrarErroInterno('imagensCatalogoService.adicionarImagensAoProduto', erro);
        throw erroComStatus(500, 'Não foi possível salvar as imagens.');
    }

    return imagens;
}

/*
 * Imagens de um registro só (uma coluna com a URL). Tabela e coluna vêm só desta lista, nunca da
 * requisição. dono: coluna que liga o registro a quem pode alterá-lo (usuário da loja ou loja do serviço).
 */
const IMAGENS = {
    logo: { tabela: 'lojas', coluna: 'imagem', pasta: 'lojas', dono: 'usuario_id', naoAchou: 'Loja não encontrada.' },
    capa: { tabela: 'lojas', coluna: 'capa', pasta: 'lojas', dono: 'usuario_id', naoAchou: 'Loja não encontrada.' },
    servico: { tabela: 'servicos', coluna: 'imagem', pasta: 'servicos', dono: 'loja_id', naoAchou: 'Serviço não encontrado.' }
};

/** Grava a nova URL (ou null) no registro. Com donoId, só altera se o registro for dele. */
async function gravarImagem({ tabela, coluna, dono, naoAchou }, id, valor, donoId) {
    const condicaoDono = donoId === null ? '' : ` AND ${dono} = ?`;
    const valores = donoId === null ? [valor, id] : [valor, id, donoId];
    const resultado = await consultar(`UPDATE ${tabela} SET ${coluna} = ? WHERE id = ?${condicaoDono}`, valores);
    if (!resultado.affectedRows) throw erroComStatus(404, naoAchou);
}

/**
 * Troca a imagem do registro (tipo: 'logo' | 'capa' | 'servico'). A anterior só é apagada
 * depois que a nova foi salva; se a gravação falhar, a nova é apagada.
 */
async function trocarImagem(tipo, { id, imagemAtual, arquivo, donoId = null }) {
    if (!arquivo) throw erroComStatus(400, 'Selecione uma imagem para enviar.');
    const campo = IMAGENS[tipo];
    const imagem = await enviarImagem(arquivo, campo.pasta);

    try {
        await gravarImagem(campo, id, imagem, donoId);
    } catch (erro) {
        await removerImagem(imagem);
        throw erro;
    }

    await removerImagem(imagemAtual);
    return imagem;
}

/** Tira a imagem do registro e apaga o arquivo. */
async function removerImagemDoRegistro(tipo, { id, imagemAtual, donoId = null }) {
    await gravarImagem(IMAGENS[tipo], id, null, donoId);
    await removerImagem(imagemAtual);
}

/** Troca a logo da loja. Com usuarioId, só altera se a loja for dele. */
function trocarImagemDaLoja({ lojaId, imagemAtual, arquivo, usuarioId = null }) {
    return trocarImagem('logo', { id: lojaId, imagemAtual, arquivo, donoId: usuarioId });
}

module.exports = { adicionarImagensAoProduto, trocarImagemDaLoja, trocarImagem, removerImagemDoRegistro };
