const express = require("express");

const router = express.Router();

const feedController = require("../Controllers/feedController");

// Pública: o feed da home mostra o mesmo catálogo que qualquer visitante vê
// (sem coordenadas das lojas, só a distância).
router.get("/", feedController.listar);

module.exports = router;
