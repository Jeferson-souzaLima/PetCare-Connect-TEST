const express = require('express');

const router = express.Router();

const impulsionamentosController = require('../Controllers/impulsionamentosController');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');

// Pública: serviços ou produtos impulsionados agora (banners "Patrocinado" no feed, em Serviços e em Produtos).
router.get('/vigentes', impulsionamentosController.listarVigentes);

// Lojista: planos, compras da própria loja e nova compra.
router.get('/planos', authMiddleware, authorizeRoles('lojista'), impulsionamentosController.listarPlanos);
router.get('/meus', authMiddleware, authorizeRoles('lojista'), impulsionamentosController.listarMeus);
router.post('/', authMiddleware, authorizeRoles('lojista'), impulsionamentosController.comprar);

module.exports = router;
