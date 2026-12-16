const Servicos = require('../Models/servicosModel');
const { responderErroInterno, responderErroDoServico } = require('../utils/erroInterno');
const { trocarImagem, removerImagemDoRegistro } = require('../Services/imagensCatalogoService');
const { removerImagem } = require('../utils/imagens');
const { filtrosServicos } = require('../utils/filtrosCatalogo');
const { validarServico } = require('../utils/validarCatalogo');
const { normalizarFicha } = require('../utils/fichaTecnica');
const { CAMPOS_SERVICO } = require('../Config/fichaTecnica');

/** Ficha do serviço pronta para gravar (texto JSON) ou { erro }. */
function fichaParaGravar(ficha) {
    const resultado = normalizarFicha(ficha, CAMPOS_SERVICO);
    return resultado.erro ? resultado : { ficha: JSON.stringify(resultado.ficha) };
}

/** Campos da ficha técnica do serviço (público). */
exports.camposFichaTecnica = (req, res) => res.json({ campos: CAMPOS_SERVICO });

//
// ===============================
// LISTAR TODOS (uso interno/admin)
// ===============================
exports.listarServicos = (req, res) => {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;

    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
        return res.status(400).json({ message: 'Parâmetros de paginação inválidos.' });
    }

    const filtros = filtrosServicos(req.query);
    if (filtros.erro) {
        return res.status(400).json({ mensagem: filtros.erro });
    }

    Servicos.getPaginados(page, limit, filtros, (err, resultado) => {
        if (err) return res.status(500).json({ message: 'Erro ao listar serviços.' });
        res.json(resultado);
    });
};

//
// ===============================
// BUSCAR SERVIÇO POR ID (PÚBLICO)
// ===============================
exports.getServico = (req, res) => {
    const id = req.params.id;

    Servicos.getById(id, (err, servico) => {
        if (err) return responderErroInterno(res, err, "servicosController.getServico");

        if (!servico) {
            return res.status(404).json({ message: "Serviço não encontrado." });
        }

        // SÓ exibe se estiver ativo
        if (servico.ativo !== 1) {
            return res.status(404).json({ message: "Serviço não disponível." });
        }

        res.json(servico);
    });
};

//
// ===============================
// LISTAR SERVIÇOS DE UMA LOJA (PÚBLICO)
// ===============================
exports.listarServicosPorLoja = (req, res) => {
    const lojaId = req.params.id;

    Servicos.getByLojaId(lojaId, (err, results) => {
        if (err) return responderErroInterno(res, err, "servicosController.listarServicosPorLoja");

        // Filtra apenas ativos
        const ativos = results.filter(s => s.ativo === 1);

        res.json(ativos);
    });
};

//
// ===============================
// CRIAR SERVIÇO (LOJISTA)
// ===============================
exports.criarServico = (req, res) => {

    const lojaId = req.usuario.loja_id;

    if (!lojaId) {
        return res.status(403).json({ message: "Loja não identificada." });
    }

    const { nome, descricao, preco, duracao_min, ativo } = req.body;

    const problema = validarServico(req.body);
    if (problema) {
        return res.status(400).json({ message: problema, mensagem: problema });
    }
    // Sem ficha no corpo, as espécies atendidas (obrigatórias) faltam e o cadastro é recusado.
    const ficha = fichaParaGravar(req.body.ficha ?? {});
    if (ficha.erro) {
        return res.status(400).json({ message: ficha.erro, mensagem: ficha.erro });
    }

    const novoServico = {
        loja_id: lojaId, // vem do token (seguro)
        nome,
        descricao,
        preco,
        duracao_min,
        ativo: ativo ?? 1,
        ficha: ficha.ficha
    };

    Servicos.create(novoServico, (err, result) => {
        if (err) return responderErroInterno(res, err, "servicosController.criarServico");

        res.status(201).json({
            message: "Serviço criado com sucesso!",
            id: result.insertId
        });
    });
};

//
// ===============================
// ATUALIZAR SERVIÇO (SÓ DONO)
// ===============================
exports.atualizarServico = (req, res) => {

    const servicoId = req.params.id;
    const lojaId = req.usuario.loja_id;

    const problema = validarServico(req.body);
    if (problema) {
        return res.status(400).json({ message: problema, mensagem: problema });
    }
    // Sem ficha (ou nula, como num serviço antigo ativado/desativado na lista): mantém a atual.
    const ficha = req.body.ficha === undefined || req.body.ficha === null ? {} : fichaParaGravar(req.body.ficha);
    if (ficha.erro) {
        return res.status(400).json({ message: ficha.erro, mensagem: ficha.erro });
    }

    Servicos.getById(servicoId, (err, servico) => {

        if (err) return responderErroInterno(res, err, "servicosController.atualizarServico");

        if (!servico) {
            return res.status(404).json({ message: "Serviço não encontrado." });
        }

        if (servico.loja_id !== lojaId) {
            return res.status(403).json({
                message: "Você não pode alterar este serviço."
            });
        }

        const { nome, descricao, preco, duracao_min, ativo } = req.body;
        Servicos.update(servicoId, { nome, descricao, preco, duracao_min, ativo, ficha: ficha.ficha }, (err) => {
            if (err) return responderErroInterno(res, err, "servicosController.atualizarServico");

            res.json({ message: "Serviço atualizado com sucesso!" });
        });
    });
};

//
// ===============================
// DELETAR SERVIÇO (SÓ DONO)
// ===============================
exports.deletarServico = (req, res) => {

    const servicoId = req.params.id;
    const lojaId = req.usuario.loja_id;

    Servicos.getById(servicoId, (err, servico) => {

        if (err) return responderErroInterno(res, err, "servicosController.deletarServico");

        if (!servico) {
            return res.status(404).json({ message: "Serviço não encontrado." });
        }

        if (servico.loja_id !== lojaId) {
            return res.status(403).json({
                message: "Você não pode deletar este serviço."
            });
        }

        Servicos.delete(servicoId, async (err) => {
            if (err) return responderErroInterno(res, err, "servicosController.deletarServico");

            await removerImagem(servico.imagem);

            res.json({ message: "Serviço deletado com sucesso!" });
        });
    });
};

// ===============================
// LISTAR SERVIÇOS DO LOJISTA LOGADO
// ===============================
exports.listarMeusServicos = (req, res) => {
    const lojaId = req.usuario.loja_id;

    if (!lojaId) {
        return res.status(403).json({ message: 'Loja não identificada.' });
    }

    Servicos.getByLojaId(lojaId, (err, results) => {
        if (err) return responderErroInterno(res, err, "servicosController.listarMeusServicos");
        res.json(results);
    });
};

// ===============================
// FOTO DO SERVIÇO (SÓ DONO)
// ===============================

/** Carrega o serviço da rota em req.servico, só se for da loja do lojista logado. */
exports.carregarMeuServico = (req, res, next) => {
    const servicoId = Number(req.params.id);
    const lojaId = req.usuario.loja_id;

    if (!Number.isInteger(servicoId) || servicoId < 1) {
        return res.status(400).json({ mensagem: 'Serviço inválido.' });
    }
    if (!lojaId) {
        return res.status(403).json({ mensagem: 'Loja não identificada.' });
    }

    Servicos.getById(servicoId, (err, servico) => {
        if (err) return responderErroInterno(res, err, 'servicosController.carregarMeuServico');
        if (!servico) return res.status(404).json({ mensagem: 'Serviço não encontrado.' });
        if (servico.loja_id !== lojaId) {
            return res.status(403).json({ mensagem: 'Você não pode alterar este serviço.' });
        }
        req.servico = servico;
        return next();
    });
};

exports.atualizarImagemServico = async (req, res) => {
    try {
        const imagem = await trocarImagem('servico', {
            id: req.servico.id,
            imagemAtual: req.servico.imagem,
            arquivo: req.file,
            donoId: req.servico.loja_id
        });
        return res.json({ mensagem: 'Foto do serviço atualizada.', imagem });
    } catch (erro) {
        return responderErroDoServico(res, erro, 'servicosController.atualizarImagemServico', 'Não foi possível enviar a foto.');
    }
};

exports.removerImagemServico = async (req, res) => {
    try {
        await removerImagemDoRegistro('servico', { id: req.servico.id, imagemAtual: req.servico.imagem, donoId: req.servico.loja_id });
        return res.json({ mensagem: 'Foto do serviço removida.', imagem: null });
    } catch (erro) {
        return responderErroDoServico(res, erro, 'servicosController.removerImagemServico', 'Não foi possível remover a foto.');
    }
};
