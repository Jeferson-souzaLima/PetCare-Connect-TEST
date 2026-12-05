const { consultar, transacao } = require('../utils/transacao');
const { distanciaKmSql } = require('../utils/distanciaSql');

/*
 * Impulsionamento de serviços (migração 20261205). Um impulsionamento está vigente
 * quando foi pago e agora está entre inicio e fim.
 */
const VIGENTE_SQL = "i.status = 'pago' AND NOW() >= i.inicio AND NOW() < i.fim";

/** Planos à venda, na ordem de exibição. */
exports.listarPlanos = () => consultar(
    'SELECT id, nome, dias, preco FROM planos_impulsionamento WHERE ativo = 1 ORDER BY ordem, id'
);

exports.buscarPlano = async (planoId) => {
    const [plano] = await consultar(
        'SELECT id, nome, dias, preco FROM planos_impulsionamento WHERE id = ? AND ativo = 1',
        [planoId]
    );
    return plano || null;
};

/** O serviço, só se for da loja informada (ownership), com a situação da loja. */
exports.buscarServicoDaLoja = async (servicoId, lojaId) => {
    const [servico] = await consultar(
        `SELECT s.id, s.nome, s.ativo, l.ativo AS loja_ativa
         FROM servicos s INNER JOIN lojas l ON l.id = s.loja_id
         WHERE s.id = ? AND s.loja_id = ?`,
        [servicoId, lojaId]
    );
    return servico || null;
};

/** Registra a compra aguardando pagamento; dias e valor vêm do plano (preço de hoje). */
exports.criar = async ({ lojaId, servicoId, plano }) => {
    const resultado = await consultar(
        `INSERT INTO impulsionamentos (loja_id, servico_id, plano_id, dias, valor)
         VALUES (?, ?, ?, ?, ?)`,
        [lojaId, servicoId, plano.id, plano.dias, plano.preco]
    );
    return resultado.insertId;
};

exports.buscarPorId = async (id) => {
    const [impulsionamento] = await consultar(
        'SELECT id, loja_id, servico_id, dias, valor, status, inicio, fim FROM impulsionamentos WHERE id = ?',
        [id]
    );
    return impulsionamento || null;
};

/*
 * Pagamento aprovado: começa agora ou, se o serviço já está impulsionado, quando o
 * período atual acabar (as compras se somam). Só sai de "aguardando_pagamento" ou
 * "recusado" (aviso repetido não estende de novo). Retorna true se ativou.
 */
exports.ativar = (id, gatewayPaymentId) => transacao(async () => {
    const [atual] = await consultar(
        "SELECT id, servico_id, dias FROM impulsionamentos WHERE id = ? AND status IN ('aguardando_pagamento', 'recusado') FOR UPDATE",
        [id]
    );
    if (!atual) return false;

    const [{ fim_atual: fimAtual }] = await consultar(
        `SELECT MAX(fim) AS fim_atual FROM impulsionamentos
         WHERE servico_id = ? AND status = 'pago' AND fim > NOW() FOR UPDATE`,
        [atual.servico_id]
    );
    await consultar(
        `UPDATE impulsionamentos
         SET status = 'pago', gateway_payment_id = ?,
             inicio = GREATEST(NOW(), COALESCE(?, NOW())),
             fim = GREATEST(NOW(), COALESCE(?, NOW())) + INTERVAL dias DAY
         WHERE id = ?`,
        [String(gatewayPaymentId), fimAtual, fimAtual, id]
    );
    return true;
});

/** Pagamento recusado/cancelado/expirado: só enquanto aguardava. */
exports.marcarRecusado = (id, gatewayPaymentId) => consultar(
    "UPDATE impulsionamentos SET status = 'recusado', gateway_payment_id = ? WHERE id = ? AND status = 'aguardando_pagamento'",
    [String(gatewayPaymentId), id]
);

/** Pagamento estornado (devolvido ao lojista): sai do ar na hora. */
exports.marcarEstornado = (id) => consultar(
    "UPDATE impulsionamentos SET status = 'estornado', fim = LEAST(COALESCE(fim, NOW()), NOW()) WHERE id = ? AND status = 'pago'",
    [id]
);

/**
 * Compras da loja para a tela do lojista. situacao: "vigente" | "agendado" (começa quando o
 * atual acabar) | "encerrado" | "aguardando_pagamento" | "recusado" | "estornado".
 */
exports.listarDaLoja = (lojaId) => consultar(
    `SELECT i.id, i.servico_id, s.nome AS servico_nome, i.dias, i.valor, i.status,
        DATE_FORMAT(i.inicio, '%Y-%m-%dT%H:%i:%s') AS inicio,
        DATE_FORMAT(i.fim, '%Y-%m-%dT%H:%i:%s') AS fim,
        DATE_FORMAT(i.created_at, '%Y-%m-%dT%H:%i:%s') AS criado_em,
        CASE
            WHEN i.status <> 'pago' THEN i.status
            WHEN NOW() < i.inicio THEN 'agendado'
            WHEN NOW() < i.fim THEN 'vigente'
            ELSE 'encerrado'
        END AS situacao
     FROM impulsionamentos i
     INNER JOIN servicos s ON s.id = i.servico_id
     WHERE i.loja_id = ?
     ORDER BY i.id DESC
     LIMIT 50`,
    [lojaId]
);

/*
 * Serviços impulsionados agora (ativos, de lojas ativas), um por serviço. Com localização,
 * os mais perto primeiro; sem ela (ou loja sem coordenadas), em rodízio pela semente do dia.
 */
exports.listarVigentes = ({ coordenadas, semente, limite }) => {
    const distancia = coordenadas ? distanciaKmSql('l.') : 'NULL';
    return consultar(
        `SELECT s.id, s.nome, s.descricao, s.preco, s.duracao_min, s.loja_id,
            l.nome_fantasia AS loja_nome, l.imagem AS loja_imagem,
            ${distancia} AS distancia,
            MAX(i.fim) AS impulsionado_ate
         FROM impulsionamentos i
         INNER JOIN servicos s ON s.id = i.servico_id
         INNER JOIN lojas l ON l.id = s.loja_id
         WHERE ${VIGENTE_SQL} AND s.ativo = 1 AND l.ativo = 1
         GROUP BY s.id, s.nome, s.descricao, s.preco, s.duracao_min, s.loja_id, l.nome_fantasia, l.imagem, l.latitude, l.longitude
         ORDER BY (distancia IS NULL), distancia, CRC32(CONCAT(?, ':', s.id)), s.id
         LIMIT ?`,
        [...(coordenadas ? [coordenadas.lat, coordenadas.lng, coordenadas.lat] : []), semente, limite]
    );
};

/** Ids dos serviços da loja que estão impulsionados agora (selo na lista do lojista). */
exports.servicosVigentesDaLoja = async (lojaId) => {
    const linhas = await consultar(
        `SELECT i.servico_id, DATE_FORMAT(MAX(i.fim), '%Y-%m-%dT%H:%i:%s') AS ate
         FROM impulsionamentos i
         WHERE i.loja_id = ? AND i.status = 'pago' AND i.fim > NOW()
         GROUP BY i.servico_id`,
        [lojaId]
    );
    return linhas;
};
