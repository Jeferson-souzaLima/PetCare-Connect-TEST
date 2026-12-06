const { consultar } = require('../utils/transacao');
const { camposPrecoSql, produtoNaVitrineSql } = require('../utils/vitrineProduto');
const { distanciaKmSql } = require('../utils/distanciaSql');
const { STATUS_PEDIDO_VENDIDO, STATUS_AGENDAMENTO_REALIZADO } = require('../Config/statusVendas');

/*
 * Vitrines da home, cada uma com regra real:
 * - Destaques da Semana: os produtos mais vendidos nos últimos 7 dias primeiro; o resto da
 *   faixa é completado em rodízio entre as lojas (um produto de cada loja por vez, as mais
 *   perto primeiro com localização), para uma loja não ocupar a faixa sozinha.
 * - Mais pedidos: só produtos com vendas nos últimos 30 dias, do mais vendido ao menos.
 * - Mais agendados: só serviços com agendamentos realizados nos últimos 30 dias.
 * Tudo só com produto/serviço na vitrine e loja ativa.
 */
const FOTO_PRINCIPAL_SQL = `(SELECT pi.caminho FROM produtoimagens pi
    WHERE pi.produto_id = p.id ORDER BY pi.principal DESC, pi.id ASC LIMIT 1)`;

// Ordem: primeiro os vendidos (do mais vendido ao menos); depois o rodízio entre as lojas
// (rodada = posição do produto dentro da sua loja), as mais perto primeiro.
function produtosVendidos({ dias, coordenadas, semente, limite, soComVendas }) {
    const distancia = coordenadas ? distanciaKmSql('l.') : 'NULL';
    return consultar(
        `WITH vendas AS (
            SELECT ip.item_id, SUM(ip.quantidade) AS unidades
            FROM itenspedido ip
            INNER JOIN pedidos pe ON pe.id = ip.pedido_id
            WHERE ip.tipo = 'produto'
              AND pe.status IN (?)
              AND pe.data_pedido >= NOW() - INTERVAL ? DAY
            GROUP BY ip.item_id
        )
        SELECT p.id, p.nome, ${camposPrecoSql('p.')}, p.estoque,
            l.id AS loja_id, l.nome_fantasia AS loja_nome, l.imagem AS loja_logo,
            COALESCE(v.unidades, 0) AS unidades,
            ${distancia} AS distancia,
            ROW_NUMBER() OVER (PARTITION BY l.id ORDER BY COALESCE(v.unidades, 0) DESC, CRC32(CONCAT(?, ':', p.id)), p.id) AS rodada,
            ${FOTO_PRINCIPAL_SQL} AS imagem
        FROM produtos p
        INNER JOIN lojas l ON l.id = p.loja_id
        LEFT JOIN vendas v ON v.item_id = p.id
        WHERE ${produtoNaVitrineSql('p.')} AND l.ativo = 1${soComVendas ? ' AND v.unidades > 0' : ''}
        ORDER BY (unidades > 0) DESC, unidades DESC, rodada, (distancia IS NULL), distancia, CRC32(CONCAT(?, ':', p.id)), p.id
        LIMIT ?`,
        [STATUS_PEDIDO_VENDIDO, dias, ...(coordenadas ? [coordenadas.lat, coordenadas.lng, coordenadas.lat] : []), semente, semente, limite]
    );
}

exports.destaquesDaSemana = ({ coordenadas, semente, limite }) =>
    produtosVendidos({ dias: 7, coordenadas, semente, limite, soComVendas: false });

exports.maisPedidos = ({ semente, limite }) =>
    produtosVendidos({ dias: 30, coordenadas: null, semente, limite, soComVendas: true });

exports.maisAgendados = ({ limite }) => consultar(
    `WITH agendados AS (
        SELECT a.servico_id, COUNT(*) AS agendamentos
        FROM agendamentos a
        WHERE a.status IN (?)
          AND a.created_at >= NOW() - INTERVAL 30 DAY
        GROUP BY a.servico_id
    )
    SELECT s.id, s.nome, s.preco, s.duracao_min, s.loja_id,
        l.nome_fantasia AS loja_nome, l.imagem AS loja_imagem, ag.agendamentos
    FROM agendados ag
    INNER JOIN servicos s ON s.id = ag.servico_id
    INNER JOIN lojas l ON l.id = s.loja_id
    WHERE s.ativo = 1 AND l.ativo = 1
    ORDER BY ag.agendamentos DESC, s.id
    LIMIT ?`,
    [STATUS_AGENDAMENTO_REALIZADO, limite]
);
