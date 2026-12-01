const express = require("express");

const router = express.Router();

const geolocalizacaoController = require("../Controllers/geolocalizacaoController");
const { limitarConsultaLocalizacao } = require("../middlewares/rateLimitAuth");

// Públicas: transformam coordenadas em cidade e CEP/cidade em coordenadas.
router.get("/reverso", limitarConsultaLocalizacao, geolocalizacaoController.reverso);
router.get("/local", limitarConsultaLocalizacao, geolocalizacaoController.local);

// Pública: lojas, produtos e serviços perto de um ponto (o mesmo catálogo que qualquer
// visitante vê). Antes exigia login e a home de quem não estava logado recebia 401.
// As coordenadas das lojas não vão na resposta, só a distância.
router.post("/", geolocalizacaoController.buscar);

module.exports = router;