const Servicos = require('../Models/servicosModel');
const { responderErroInterno } = require('../utils/erroInterno');
const { filtrosServicos } = require('../utils/filtrosCatalogo');
const { validarServico } = require('../utils/validarCatalogo');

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

    const novoServico = {
        loja_id: lojaId, // vem do token (seguro)
        nome,
        descricao,
        preco,
        duracao_min,
        ativo: ativo ?? 1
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

        Servicos.update(servicoId, req.body, (err) => {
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

        Servicos.delete(servicoId, (err) => {
            if (err) return responderErroInterno(res, err, "servicosController.deletarServico");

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
