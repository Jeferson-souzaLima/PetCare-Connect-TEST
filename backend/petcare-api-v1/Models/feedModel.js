const db = require("../db");
const { camposPrecoSql, produtoNaVitrineSql } = require("../utils/vitrineProduto");
const { distanciaKmSql } = require("../utils/distanciaSql");
const { entregaDisponivelSql } = require("../utils/entregaLoja");

const { RAIO_PADRAO_KM, FAIXAS_FEED_KM } = require("../Config/geolocalizacaoConfig");

/*
 * Feed da home: produtos e serviços ativos de lojas ativas, em "rodízio por proximidade".
 *
 * - Rodadas: cada rodada tem no máximo 1 item de cada loja (alternando produto e serviço),
 *   então uma loja com 500 itens aparece no mesmo ritmo que uma com 5.
 * - Dentro da rodada, as lojas das faixas de distância mais próximas vêm primeiro; na mesma
 *   faixa, a ordem das lojas é sorteada pela semente (a loja 300 m mais perto não lidera sempre).
 * - Lojas além do raio padrão vêm depois de todas as rodadas das lojas do raio.
 * - A semente também escolhe qual item de cada loja aparece antes. Mesma semente = mesma
 *   ordem, então a paginação não repete nem pula itens.
 */

// Índice da última faixa que ainda está dentro do raio padrão (as seguintes são "mais longe").
const FAIXA_DO_RAIO = FAIXAS_FEED_KM.findIndex((km) => km >= RAIO_PADRAO_KM);
// Sem localização, ou loja sem coordenadas: depois de todas as faixas.
const FAIXA_SEM_DISTANCIA = FAIXAS_FEED_KM.length + 1;

// Haversine em km (lat, lng, lat).
const DISTANCIA_SQL = distanciaKmSql('l.');

const FAIXA_SQL = `CASE WHEN lf.distancia IS NULL THEN ${FAIXA_SEM_DISTANCIA} ${FAIXAS_FEED_KM
    .map((km, i) => `WHEN lf.distancia <= ${Number(km)} THEN ${i}`)
    .join(" ")} ELSE ${FAIXAS_FEED_KM.length} END`;

function montarConsulta(comLocalizacao) {
    return `
        WITH itens AS (
            SELECT 'produto' AS tipo, p.id, p.loja_id, p.nome, ${camposPrecoSql('p.')}, p.estoque, NULL AS duracao_min, NULL AS imagem_servico
            FROM produtos p
            WHERE ${produtoNaVitrineSql('p.')}
            UNION ALL
            SELECT 'servico' AS tipo, s.id, s.loja_id, s.nome, s.preco, NULL AS preco_original, NULL AS estoque, s.duracao_min, s.imagem AS imagem_servico
            FROM servicos s
            WHERE s.ativo = 1
        ),
        lojas_feed AS (
            SELECT l.id, l.nome_fantasia, l.imagem, ${entregaDisponivelSql('l.')} AS entrega_ativa,
                ${comLocalizacao ? DISTANCIA_SQL : "NULL"} AS distancia
            FROM lojas l
            WHERE l.ativo = 1
        ),
        lojas_faixa AS (
            SELECT lf.*, ${FAIXA_SQL} AS faixa
            FROM lojas_feed lf
        ),
        ordenados AS (
            SELECT i.*, lf.nome_fantasia AS loja_nome, lf.imagem AS loja_imagem, lf.entrega_ativa AS loja_entrega_ativa, lf.distancia, lf.faixa,
                ROW_NUMBER() OVER (
                    PARTITION BY i.loja_id, i.tipo
                    ORDER BY CRC32(CONCAT(?, ':', i.tipo, ':', i.id)), i.id
                ) AS ordem_no_tipo
            FROM itens i
            INNER JOIN lojas_faixa lf ON lf.id = i.loja_id
        ),
        rodadas AS (
            SELECT o.*,
                ROW_NUMBER() OVER (
                    PARTITION BY o.loja_id
                    ORDER BY o.ordem_no_tipo, CRC32(CONCAT(?, ':', o.loja_id, ':', o.tipo)), o.tipo
                ) AS rodada
            FROM ordenados o
        ),
        numerados AS (
            SELECT r.*,
                ROW_NUMBER() OVER (
                    ORDER BY (r.faixa > ${FAIXA_DO_RAIO}), r.rodada, r.faixa,
                        CRC32(CONCAT(?, ':', r.loja_id)), r.loja_id, r.tipo, r.id
                ) AS posicao,
                COUNT(*) OVER () AS total
            FROM rodadas r
        )
        SELECT n.tipo, n.id, n.loja_id, n.nome, n.preco, n.preco_original, n.estoque, n.duracao_min,
            n.loja_nome, n.loja_imagem, n.loja_entrega_ativa, n.distancia, n.faixa, n.total,
            CASE WHEN n.tipo = 'produto' THEN (
                SELECT pi.caminho FROM produtoimagens pi
                WHERE pi.produto_id = n.id
                ORDER BY pi.principal DESC, pi.id ASC
                LIMIT 1
            ) ELSE n.imagem_servico END AS imagem
        FROM numerados n
        WHERE n.posicao > ? AND n.posicao <= ?
        ORDER BY n.posicao
    `;
}

/**
 * Linha do banco → item no formato dos cards da home (ProdutoCardHome e ServicoLinhaFeed).
 * loja_entrega_ativa: a loja entrega de verdade (para o card de loja dos blocos do feed).
 */
function paraItemDoFeed(linha) {
    const distancia = linha.distancia === null || linha.distancia === undefined
        ? null
        : Math.round(Number(linha.distancia) * 10) / 10;
    const comum = {
        tipo: linha.tipo, id: linha.id, loja_id: linha.loja_id, nome: linha.nome, preco: linha.preco, distancia,
        perto: Number(linha.faixa) <= FAIXA_DO_RAIO,
        loja_entrega_ativa: Number(linha.loja_entrega_ativa) === 1
    };

    if (linha.tipo === "produto") {
        return {
            ...comum,
            preco_original: linha.preco_original,
            estoque: linha.estoque,
            imagens: linha.imagem ? [{ caminho: linha.imagem, principal: 1 }] : [],
            loja: { id: linha.loja_id, nome: linha.loja_nome, logo: linha.loja_imagem }
        };
    }
    return { ...comum, duracao_min: linha.duracao_min, imagem: linha.imagem, loja_nome: linha.loja_nome, loja_imagem: linha.loja_imagem };
}

/** Uma página do feed. coordenadas: { lat, lng } ou null (sem localização escolhida). */
exports.listar = ({ coordenadas, semente, pagina, limite }, callback) => {
    const inicio = (pagina - 1) * limite;
    const valores = [
        ...(coordenadas ? [coordenadas.lat, coordenadas.lng, coordenadas.lat] : []),
        semente, semente, semente,
        inicio, inicio + limite
    ];

    db.query(montarConsulta(Boolean(coordenadas)), valores, (erro, linhas) => {
        if (erro) return callback(erro);

        const total = linhas.length ? Number(linhas[0].total) : 0;
        callback(null, {
            dados: linhas.map(paraItemDoFeed),
            pagina,
            limite,
            semente,
            temMais: linhas.length > 0 && inicio + linhas.length < total
        });
    });
};
