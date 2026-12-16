const express = require('express');
const router = express.Router();
const servicosController = require('../Controllers/servicosController');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const upload = require('../middlewares/uploadMiddleware');
const uploadPlanilha = require('../middlewares/uploadPlanilha');
const importacao = require('../Controllers/importacaoCatalogoController');

//
// ===============================
// ?? ROTAS PROTEGIDAS (LOJISTA)
// ===============================

// Meus serviços (vem do token)
router.get(
    '/meus',
    authMiddleware,
    authorizeRoles('lojista'),
    servicosController.listarMeusServicos
);

router.post(
    '/',
    authMiddleware,
    authorizeRoles('lojista'),
    servicosController.criarServico
);

router.put(
    '/:id',
    authMiddleware,
    authorizeRoles('lojista'),
    servicosController.atualizarServico
);

router.delete(
    '/:id',
    authMiddleware,
    authorizeRoles('lojista'),
    servicosController.deletarServico
);

// Importação por planilha: modelo, prévia (nada é gravado) e importação
router.get('/importacao/modelo', authMiddleware, authorizeRoles('lojista'), importacao.modelo('servicos'));
router.post('/importacao/previa', authMiddleware, authorizeRoles('lojista'), uploadPlanilha, importacao.previa('servicos'));
router.post('/importacao', authMiddleware, authorizeRoles('lojista'), uploadPlanilha, importacao.importar('servicos'));

// Foto do serviço (campo "imagem": JPEG ou PNG, até 5 MB). O dono é conferido antes de receber o arquivo.
router.post('/:id/imagem', authMiddleware, authorizeRoles('lojista'), servicosController.carregarMeuServico, upload.single('imagem'), servicosController.atualizarImagemServico);
router.delete('/:id/imagem', authMiddleware, authorizeRoles('lojista'), servicosController.carregarMeuServico, servicosController.removerImagemServico);

//
// ===============================
// ?? ROTAS PÚBLICAS
// ===============================

// Campos da ficha técnica (antes de "/:id")
router.get('/ficha-tecnica', servicosController.camposFichaTecnica);

// Serviços de uma loja específica (ativos)
router.get('/loja/:id', servicosController.listarServicosPorLoja);

// Lista todos (se quiser manter público)
router.get('/', servicosController.listarServicos);

// Detalhe (somente ativo)
router.get('/:id', servicosController.getServico);

module.exports = router;