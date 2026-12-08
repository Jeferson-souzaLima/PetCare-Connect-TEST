const ImpulsionamentosModel = require('../Models/impulsionamentosModel');
const { impulsionamentoAVenda, iniciarCompra } = require('../Services/impulsionamentoService');
const { coordenadasValidas } = require('../utils/coordenadas');
const { agoraNoHorarioDasLojas } = require('../utils/dataLocal');
const { responderErroInterno, responderErroDoServico } = require('../utils/erroInterno');
const { arredondarKm, produtoParaCard } = require('../utils/vitrineProduto');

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

// GET /impulsionamentos/meus (lojista): se a venda está aberta, compras e os serviços e produtos impulsionados agora.
exports.listarMeus = async (req, res) => {
    const lojaId = lojaDoToken(req, res);
    if (!lojaId) return undefined;
    try {
        const [compras, itens] = await Promise.all([
            ImpulsionamentosModel.listarDaLoja(lojaId),
            ImpulsionamentosModel.itensImpulsionadosDaLoja(lojaId)
        ]);
        return res.json({
            a_venda: impulsionamentoAVenda(),
            compras: compras.map((compra) => ({ ...compra, valor: Number(compra.valor) })),
            servicos_impulsionados: itens.filter((i) => i.servico_id).map(({ servico_id, ate }) => ({ servico_id, ate })),
            produtos_impulsionados: itens.filter((i) => i.produto_id).map(({ produto_id, ate }) => ({ produto_id, ate }))
        });
    } catch (erro) {
        return responderErroInterno(res, erro, 'impulsionamentosController.listarMeus');
    }
};

// POST /impulsionamentos (lojista) { servico_id ou produto_id, plano_id } → link de pagamento.
exports.comprar = async (req, res) => {
    const lojaId = lojaDoToken(req, res);
    if (!lojaId) return undefined;
    const { servico_id: servicoId, produto_id: produtoId, plano_id: planoId } = req.body ?? {};
    try {
        const compra = await iniciarCompra({
            lojaId,
            servicoId: servicoId === undefined ? undefined : Number(servicoId),
            produtoId: produtoId === undefined ? undefined : Number(produtoId),
            planoId: Number(planoId)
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

const servicoParaBanner = (servico) => ({
    ...servico,
    preco: Number(servico.preco),
    distancia: arredondarKm(servico.distancia),
    patrocinado: true
});
const produtoParaBanner = (produto) => ({ ...produtoParaCard(produto), descricao: produto.descricao, patrocinado: true });

// GET /impulsionamentos/vigentes?tipo=servico|produto&latitude=&longitude=&semente= (público):
// banners "Patrocinado". Sem tipo: serviços.
exports.listarVigentes = async (req, res) => {
    const tipo = req.query.tipo ?? 'servico';
    if (tipo !== 'servico' && tipo !== 'produto') {
        return res.status(400).json({ mensagem: 'Tipo inválido.' });
    }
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
        const filtros = { coordenadas, semente, limite: LIMITE_VIGENTES };
        if (tipo === 'produto') {
            return res.json((await ImpulsionamentosModel.listarProdutosVigentes(filtros)).map(produtoParaBanner));
        }
        return res.json((await ImpulsionamentosModel.listarServicosVigentes(filtros)).map(servicoParaBanner));
    } catch (erro) {
        return responderErroInterno(res, erro, 'impulsionamentosController.listarVigentes');
    }
};
