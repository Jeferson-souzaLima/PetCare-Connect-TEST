// controllers/lojasController.js
const lojaModel = require('../Models/lojasModel');
const { responderErroInterno, registrarErroInterno } = require('../utils/erroInterno');
const { filtrosLojas } = require('../utils/filtrosCatalogo');

// Listar todas as lojas
exports.listarLojas = (req, res) => {

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;

    if (
        !Number.isInteger(page) ||
        page < 1 ||
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 100
    ) {
        return res.status(400).json({
            mensagem: "Parâmetros de paginação inválidos."
        });
    }

    const filtros = filtrosLojas(req.query);
    if (filtros.erro) {
        return res.status(400).json({ mensagem: filtros.erro });
    }

    lojaModel.getPaginados(
        page,
        limit,
        filtros,
        (err, resultado) => {

            if (err) {
                registrarErroInterno('lojasController', err);

                return res.status(500).json({
                    mensagem: "Erro ao listar lojas."
                });
            }

            res.json(resultado);
        }
    );
};

// Buscar loja por ID (pública)
exports.getLojaPorId = (req, res) => {
    lojaModel.getPublicaPorId(req.params.id, (err, loja) => {
        if (err) return responderErroInterno(res, err, "lojasController.getLojaPorId");
        if (!loja) return res.status(404).json({ mensagem: "Loja não encontrada." });
        res.json(loja);
    });
};
