const express = require('express');

const router = express.Router();

const vitrinesController = require('../Controllers/vitrinesController');

// Públicas: vitrines da home (Destaques da Semana, Mais pedidos, Mais agendados).
router.get('/destaques-semana', vitrinesController.destaquesDaSemana);
router.get('/mais-pedidos', vitrinesController.maisPedidos);
router.get('/mais-agendados', vitrinesController.maisAgendados);

module.exports = router;
