const vitrinesModel = require('../Models/vitrinesModel');
const { marcarMaisVendidos } = require('../Services/maisVendidosService');
const { coordenadasValidas } = require('../utils/coordenadas');
const { agoraNoHorarioDasLojas } = require('../utils/dataLocal');
const { responderErroInterno } = require('../utils/erroInterno');

const LIMITE = 12;

const sementeDoDia = () => Number(agoraNoHorarioDasLojas().data.replace(/-/g, ''));
const arredondar = (km) => (km === null || km === undefined ? null : Math.round(Number(km) * 10) / 10);

/** Linha do banco → produto no formato dos cards da home (ProdutoCardHome). */
const paraProduto = (linha) => ({
    tipo: 'produto',
    id: linha.id,
    nome: linha.nome,
    preco: linha.preco,
    preco_original: linha.preco_original,
    estoque: linha.estoque,
    distancia: arredondar(linha.distancia),
    imagens: linha.imagem ? [{ caminho: linha.imagem, principal: 1 }] : [],
    loja: { id: linha.loja_id, nome: linha.loja_nome, logo: linha.loja_logo }
});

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
        return res.json(await marcarMaisVendidos(linhas.map(paraProduto)));
    } catch (falha) {
        return responderErroInterno(res, falha, 'vitrinesController.destaquesDaSemana');
    }
};

// GET /vitrines/mais-pedidos
exports.maisPedidos = async (req, res) => {
    try {
        const linhas = await vitrinesModel.maisPedidos({ semente: sementeDoDia(), limite: LIMITE });
        return res.json(await marcarMaisVendidos(linhas.map(paraProduto)));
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
