const vitrinesModel = require('../Models/vitrinesModel');
const { marcarMaisVendidos } = require('../Services/maisVendidosService');
const { coordenadasValidas } = require('../utils/coordenadas');
const { agoraNoHorarioDasLojas } = require('../utils/dataLocal');
const { responderErroInterno } = require('../utils/erroInterno');
const { produtoParaCard } = require('../utils/vitrineProduto');

const LIMITE = 12;

const sementeDoDia = () => Number(agoraNoHorarioDasLojas().data.replace(/-/g, ''));

/** Localização opcional: { coordenadas } ou { erro } quando veio inválida. */
function lerLocalizacao({ latitude, longitude }) {
    const sem = (latitude === undefined || latitude === '') && (longitude === undefined || longitude === '');
    if (sem) return { coordenadas: null };
    const coordenadas = coordenadasValidas(latitude, longitude);
    return coordenadas ? { coordenadas } : { erro: 'Latitude e longitude inválidas.' };
}

// GET /vitrines/destaques-semana?latitude=&longitude=
exports.destaquesDaSemana = async (req, res) => {
    const { coordenadas, erro } = lerLocalizacao(req.query);
    if (erro) return res.status(400).json({ mensagem: erro });
    try {
        const linhas = await vitrinesModel.destaquesDaSemana({ coordenadas, semente: sementeDoDia(), limite: LIMITE });
        return res.json(await marcarMaisVendidos(linhas.map(produtoParaCard)));
    } catch (falha) {
        return responderErroInterno(res, falha, 'vitrinesController.destaquesDaSemana');
    }
};

// GET /vitrines/mais-pedidos
exports.maisPedidos = async (req, res) => {
    try {
        const linhas = await vitrinesModel.maisPedidos({ semente: sementeDoDia(), limite: LIMITE });
        return res.json(await marcarMaisVendidos(linhas.map(produtoParaCard)));
    } catch (falha) {
        return responderErroInterno(res, falha, 'vitrinesController.maisPedidos');
    }
};

// GET /vitrines/mais-agendados
exports.maisAgendados = async (req, res) => {
    try {
        const linhas = await vitrinesModel.maisAgendados({ limite: LIMITE });
        return res.json(linhas.map((linha) => ({ tipo: 'servico', ...linha, agendamentos: Number(linha.agendamentos) })));
    } catch (falha) {
        return responderErroInterno(res, falha, 'vitrinesController.maisAgendados');
    }
};
