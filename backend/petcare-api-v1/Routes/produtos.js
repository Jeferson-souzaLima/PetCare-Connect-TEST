const express = require('express');
const router = express.Router();
const produtosController = require('../Controllers/produtosController');
const upload = require('../middlewares/uploadMiddleware');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const uploadPlanilha = require('../middlewares/uploadPlanilha');
const importacao = require('../Controllers/importacaoCatalogoController');

// Produtos específicos do lojista/distribuidoras
router.get('/meus', authMiddleware, authorizeRoles('lojista'), produtosController.listarMeusProdutos);
router.get('/distribuidoras', authMiddleware, authorizeRoles('lojista'), produtosController.listarProdutosDistribuidoras);

// Importação por planilha (lojista): modelo, prévia (nada é gravado) e importação
router.get('/importacao/modelo', authMiddleware, authorizeRoles('lojista'), importacao.modelo('produtos'));
router.post('/importacao/previa', authMiddleware, authorizeRoles('lojista'), uploadPlanilha, importacao.previa('produtos'));
router.post('/importacao', authMiddleware, authorizeRoles('lojista'), uploadPlanilha, importacao.importar('produtos'));

// Produtos de uma loja específica (público)
router.get('/loja/:id', produtosController.listarProdutosPorLoja);

// Categorias de produto (público; antes de "/:id")
router.get('/categorias', produtosController.listarCategorias);
router.get('/ficha-tecnica', produtosController.camposFichaTecnica);

// CRUD público/admin
router.get('/', produtosController.listarProdutos);
router.get('/:id', produtosController.getProduto);

// CRUD protegido para lojista
router.post('/', authMiddleware, authorizeRoles('lojista'), produtosController.criarProduto);
router.put('/:id', authMiddleware, authorizeRoles('lojista'), produtosController.atualizarProduto);
router.delete('/:id', authMiddleware, authorizeRoles('lojista'), produtosController.deletarProduto);

// Upload de imagens
router.post('/:id/imagens', authMiddleware, authorizeRoles('lojista'), upload.array('imagens', 10), produtosController.uploadImagensProduto);
router.delete('/:produtoId/imagens/:imagemId', authMiddleware, authorizeRoles('lojista'), produtosController.deletarImagemProduto);
router.patch('/:produtoId/imagens/:imagemId/principal', authMiddleware, authorizeRoles('lojista'), produtosController.definirImagemPrincipal);

module.exports = router;
