const feedModel = require("../Models/feedModel");
const { marcarMaisVendidos } = require("../Services/maisVendidosService");
const { coordenadasValidas } = require("../utils/coordenadas");
const { agoraNoHorarioDasLojas } = require("../utils/dataLocal");
const { registrarErroInterno } = require("../utils/erroInterno");

const LIMITE_PADRAO = 20;
const LIMITE_MAXIMO = 50;
const PAGINA_MAXIMA = 500;
const SEMENTE_MAXIMA = 2147483647;

function inteiroEntre(valor, padrao, minimo, maximo) {
    if (valor === undefined || valor === "") return padrao;
    const numero = Number(valor);
    return Number.isInteger(numero) && numero >= minimo && numero <= maximo ? numero : null;
}

/** Semente do dia (ex.: 20261201): a ordem do feed muda uma vez por dia. */
function sementeDoDia() {
    return Number(agoraNoHorarioDasLojas().data.replace(/-/g, ""));
}

// GET /feed?latitude=&longitude=&page=&limit=&semente=
// A resposta traz a semente usada; o front a reenvia nas próximas páginas para a ordem não mudar.
exports.listar = (req, res) => {
    const { latitude, longitude } = req.query;
    const pagina = inteiroEntre(req.query.page, 1, 1, PAGINA_MAXIMA);
    const limite = inteiroEntre(req.query.limit, LIMITE_PADRAO, 1, LIMITE_MAXIMO);
    const semente = inteiroEntre(req.query.semente, sementeDoDia(), 1, SEMENTE_MAXIMA);

    if (pagina === null || limite === null || semente === null) {
        return res.status(400).json({ mensagem: "Parâmetros de paginação inválidos." });
    }

    const semLocalizacao = (latitude === undefined || latitude === "") && (longitude === undefined || longitude === "");
    const coordenadas = semLocalizacao ? null : coordenadasValidas(latitude, longitude);
    if (!semLocalizacao && !coordenadas) {
        return res.status(400).json({ mensagem: "Latitude e longitude inválidas." });
    }

    feedModel.listar({ coordenadas, semente, pagina, limite }, (erro, resultado) => {
        if (erro) {
            registrarErroInterno("feedController.listar", erro);
            return res.status(500).json({ mensagem: "Erro ao carregar o feed." });
        }
        // Selo "Mais vendido" nos produtos da página.
        return marcarMaisVendidos(resultado.dados)
            .then((dados) => res.status(200).json({ ...resultado, dados }));
    });
};
