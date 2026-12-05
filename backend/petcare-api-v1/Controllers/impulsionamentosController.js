const ImpulsionamentosModel = require('../Models/impulsionamentosModel');
const { iniciarCompra } = require('../Services/impulsionamentoService');
const { coordenadasValidas } = require('../utils/coordenadas');
const { agoraNoHorarioDasLojas } = require('../utils/dataLocal');
const { responderErroInterno, responderErroDoServico } = require('../utils/erroInterno');

const LIMITE_VIGENTES = 10;
const SEMENTE_MAXIMA = 2147483647;

/** Loja do token (a rota é só de lojista). */
function lojaDoToken(req, res) {
    const lojaId = req.usuario?.loja_id;
    if (!lojaId) res.status(403).json({ mensagem: 'Loja não identificada.' });
    return lojaId;
}

// GET /impulsionamentos/planos (lojista)
exports.listarPlanos = async (req, res) => {
    if (!lojaDoToken(req, res)) return undefined;
    try {
        const planos = await ImpulsionamentosModel.listarPlanos();
        return res.json(planos.map((plano) => ({ ...plano, preco: Number(plano.preco) })));
    } catch (erro) {
        return responderErroInterno(res, erro, 'impulsionamentosController.listarPlanos');
    }
};

// GET /impulsionamentos/meus (lojista): compras e os serviços impulsionados agora.
exports.listarMeus = async (req, res) => {
    const lojaId = lojaDoToken(req, res);
    if (!lojaId) return undefined;
    try {
        const [compras, servicos] = await Promise.all([
            ImpulsionamentosModel.listarDaLoja(lojaId),
            ImpulsionamentosModel.servicosVigentesDaLoja(lojaId)
        ]);
        return res.json({
            compras: compras.map((compra) => ({ ...compra, valor: Number(compra.valor) })),
            servicos_impulsionados: servicos
        });
    } catch (erro) {
        return responderErroInterno(res, erro, 'impulsionamentosController.listarMeus');
    }
};

// POST /impulsionamentos (lojista) { servico_id, plano_id } → link de pagamento.
exports.comprar = async (req, res) => {
    const lojaId = lojaDoToken(req, res);
    if (!lojaId) return undefined;
    try {
        const compra = await iniciarCompra({
            lojaId,
            servicoId: Number(req.body?.servico_id),
            planoId: Number(req.body?.plano_id)
        });
        return res.status(201).json({
            mensagem: 'Pagamento do impulsionamento iniciado.',
            impulsionamento_id: compra.impulsionamentoId,
            checkout_url: compra.checkoutUrl
        });
    } catch (erro) {
        return responderErroDoServico(res, erro, 'impulsionamentosController.comprar', 'Não foi possível iniciar o impulsionamento.');
    }
};

// GET /impulsionamentos/vigentes?latitude=&longitude=&semente= (público): banners "Patrocinado".
exports.listarVigentes = async (req, res) => {
    const { latitude, longitude } = req.query;
    const semLocalizacao = (latitude === undefined || latitude === '') && (longitude === undefined || longitude === '');
    const coordenadas = semLocalizacao ? null : coordenadasValidas(latitude, longitude);
    if (!semLocalizacao && !coordenadas) {
        return res.status(400).json({ mensagem: 'Latitude e longitude inválidas.' });
    }

    const pedida = req.query.semente === undefined || req.query.semente === '' ? null : Number(req.query.semente);
    if (pedida !== null && (!Number.isInteger(pedida) || pedida < 1 || pedida > SEMENTE_MAXIMA)) {
        return res.status(400).json({ mensagem: 'Semente inválida.' });
    }
    // Sem semente: a do dia, para o rodízio mudar uma vez por dia.
    const semente = pedida ?? Number(agoraNoHorarioDasLojas().data.replace(/-/g, ''));

    try {
        const servicos = await ImpulsionamentosModel.listarVigentes({ coordenadas, semente, limite: LIMITE_VIGENTES });
        return res.json(servicos.map((servico) => ({
            ...servico,
            preco: Number(servico.preco),
            distancia: servico.distancia === null ? null : Math.round(Number(servico.distancia) * 10) / 10,
            patrocinado: true
        })));
    } catch (erro) {
        return responderErroInterno(res, erro, 'impulsionamentosController.listarVigentes');
    }
};
