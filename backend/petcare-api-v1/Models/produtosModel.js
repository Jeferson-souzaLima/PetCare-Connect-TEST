const db = require('../db');
const { camposPrecoSql, produtoNaVitrineSql, promocaoVigenteSql } = require('../utils/vitrineProduto');
const { entregaDisponivelSql } = require('../utils/entregaLoja');
const { fichaDoBanco } = require('../utils/fichaTecnica');

// Ficha técnica: campos comuns (colunas) e os da categoria (JSON "ficha").
const CAMPOS_FICHA = ['marca', 'conteudo_valor', 'conteudo_unidade', 'codigo_barras', 'peso_kg', 'altura_cm', 'largura_cm', 'comprimento_cm', 'ficha'];
const fichaSql = (prefixo) => CAMPOS_FICHA.map((campo) => `${prefixo}${campo}`).join(', ');

//
// ===============================
// LISTAR TODOS ATIVOS (HOME)
// ===============================
exports.getAll = (callback) => {

    const query = `
        SELECT 
            p.id AS produto_id,
            p.nome AS produto_nome,
            p.descricao,
            p.preco,
            p.estoque,
            p.ativo,

            l.id AS loja_id,
            l.nome_fantasia AS loja_nome,
            l.imagem AS loja_logo,

            pi.id AS imagem_id,
            pi.caminho AS imagem_caminho,
            pi.principal AS imagem_principal

        FROM produtos p
        JOIN lojas l ON l.id = p.loja_id
        LEFT JOIN produtoimagens pi ON pi.produto_id = p.id
        WHERE p.ativo = 1
        ORDER BY p.id DESC
    `;

    db.query(query, (err, results) => {
        if (err) return callback(err);
        callback(null, agruparProdutos(results));
    });
};

//
// ===============================
// LISTAR PRODUTOS PAGINADOS (HOME)
// DISTRIBUÍDOS ENTRE LOJAS
// ===============================
// filtros (opcional): { ordem: 'preco_asc' | 'preco_desc' | null, soPromocao, termo: { sql, valores }, categoria: { sql, valores } }
exports.getPaginados = (page, limit, filtros, callback) => {

    if (typeof filtros === 'function') {
        callback = filtros;
        filtros = {};
    }

    const offset = (page - 1) * limit;
    const busca = filtros.termo ?? { sql: '', valores: [] };
    const categoria = filtros.categoria ?? { sql: '', valores: [] };
    // Busca por nome e categoria somam no mesmo WHERE (os parâmetros na mesma ordem).
    const termo = { sql: busca.sql + categoria.sql, valores: [...busca.valores, ...categoria.valores] };
    const ordemPreco = { preco_asc: 'ASC', preco_desc: 'DESC' }[filtros.ordem];
    // Só ofertas: promoção valendo, do maior desconto ao menor (sem ordem de preço pedida).
    const promocao = filtros.soPromocao ? ` AND ${promocaoVigenteSql('p.')}` : '';
    const ordemSemPreco = (prefixo) => (filtros.soPromocao
        ? `(${prefixo}preco_original - ${prefixo}preco) / ${prefixo}preco_original DESC, ${prefixo}produto_id DESC`
        // Sem ordem pedida: produtos intercalados entre as lojas (como antes).
        : `${prefixo}ordem_na_loja ASC, ${prefixo}loja_id ASC, ${prefixo}produto_id DESC`);
    const ordemPaginacao = ordemPreco
        ? `preco ${ordemPreco}, produto_id DESC`
        : ordemSemPreco('');
    const ordemFinal = ordemPreco
        ? `pp.preco ${ordemPreco}, pp.produto_id DESC`
        : ordemSemPreco('pp.');

    // 1. Conta os produtos válidos do catálogo público
    const queryTotal = `
        SELECT COUNT(*) AS total
        FROM produtos p
        INNER JOIN lojas l
            ON l.id = p.loja_id
        WHERE
            ${produtoNaVitrineSql('p.')}
            AND l.ativo = 1${termo.sql}${promocao}
    `;

    db.query(queryTotal, termo.valores, (err, totalResults) => {

        if (err) {
            return callback(err);
        }

        const total = Number(totalResults[0].total);

        // 2. Primeiro seleciona e pagina os produtos.
        // 3. Depois busca as imagens desses produtos.
        const queryProdutos = `
            WITH produtos_ordenados AS (

                SELECT
                    p.id AS produto_id,
                    p.nome AS produto_nome,
                    p.descricao,
                    ${camposPrecoSql('p.')},
                    p.estoque,
                    p.ativo,

                    l.id AS loja_id,
                    l.nome_fantasia AS loja_nome,
                    l.imagem AS loja_logo,

                    ROW_NUMBER() OVER (
                        PARTITION BY l.id
                        ORDER BY p.id DESC
                    ) AS ordem_na_loja

                FROM produtos p

                INNER JOIN lojas l
                    ON l.id = p.loja_id

                WHERE
                    ${produtoNaVitrineSql('p.')}
                    AND l.ativo = 1${termo.sql}${promocao}
            ),

            produtos_paginados AS (

                SELECT *
                FROM produtos_ordenados

                ORDER BY
                    ${ordemPaginacao}

                LIMIT ? OFFSET ?
            )

            SELECT
                pp.produto_id,
                pp.produto_nome,
                pp.descricao,
                pp.preco,
                pp.preco_original,
                pp.estoque,
                pp.ativo,

                pp.loja_id,
                pp.loja_nome,
                pp.loja_logo,

                pi.id AS imagem_id,
                pi.caminho AS imagem_caminho,
                pi.principal AS imagem_principal

            FROM produtos_paginados pp

            LEFT JOIN produtoimagens pi
                ON pi.produto_id = pp.produto_id

            ORDER BY
                ${ordemFinal}
        `;

        db.query(
            queryProdutos,
            [...termo.valores, limit, offset],
            (err, results) => {

                if (err) {
                    return callback(err);
                }

                const produtos = agruparProdutos(results);

                const temMais =
                    offset + produtos.length < total;

                callback(null, {
                    dados: produtos,
                    pagina: page,
                    limite: limit,
                    total,
                    temMais
                });
            }
        );
    });
};

//
// ===============================
// BUSCAR POR ID
// ===============================
exports.getById = (id, callback) => {

    const query = `
        SELECT 
            p.id AS produto_id,
            p.nome AS produto_nome,
            p.descricao,
            ${camposPrecoSql('p.')},
            p.estoque,
            p.ativo,
            p.loja_id,
            p.categoria_id,
            c.nome AS categoria_nome,
            c.slug AS categoria_slug,
            ${fichaSql('p.')},

            l.id AS loja_id,
            l.nome_fantasia AS loja_nome,
            l.imagem AS loja_logo,
            ${entregaDisponivelSql('l.')} AS loja_entrega_ativa,
            EXISTS (SELECT 1 FROM lojas_mercadopago mp WHERE mp.loja_id = l.id) AS loja_recebe_online,
            l.ativo AS loja_ativa,

            pi.id AS imagem_id,
            pi.caminho AS imagem_caminho,
            pi.principal AS imagem_principal

        FROM produtos p
        JOIN lojas l ON l.id = p.loja_id
        LEFT JOIN categorias_produto c ON c.id = p.categoria_id
        LEFT JOIN produtoimagens pi ON pi.produto_id = p.id
        WHERE p.id = ?
    `;

    db.query(query, [id], (err, results) => {
        if (err) return callback(err);
        if (results.length === 0) return callback(null, null);

        const produtos = agruparProdutos(results);
        callback(null, produtos[0]);
    });
};

//
// ===============================
// CRIAR
// ===============================
// Colunas do cadastro; o que não veio (promoção, SKU, código de barras, medidas) grava NULL.
const COLUNAS_CADASTRO = ['nome', 'descricao', 'preco', 'preco_promocional', 'promocao_ate', 'estoque', 'ativo', 'loja_id', 'categoria_id', 'sku', ...CAMPOS_FICHA];
const valoresDoCadastro = (produto) => COLUNAS_CADASTRO.map((coluna) => produto[coluna] ?? null);

exports.create = (produto, callback) => {

    db.query(`INSERT INTO produtos (${COLUNAS_CADASTRO.join(', ')}) VALUES (${COLUNAS_CADASTRO.map(() => '?').join(', ')})`, valoresDoCadastro(produto), callback);
};

/** Vários produtos de uma vez (importação por planilha): um INSERT só, que grava todos ou nenhum. */
exports.criarVarios = (produtos, callback) => {
    db.query(`INSERT INTO produtos (${COLUNAS_CADASTRO.join(', ')}) VALUES ?`, [produtos.map(valoresDoCadastro)], callback);
};

//
// ===============================
// ATUALIZAR
// ===============================
// Campos opcionais da edição: undefined mantém o valor atual (o estoque, para não desfazer
// as baixas das vendas; a promoção, a categoria e a ficha técnica, quando a tela não as enviou).
const CAMPOS_OPCIONAIS = ['preco_promocional', 'promocao_ate', 'estoque', 'categoria_id', 'sku', ...CAMPOS_FICHA];

exports.update = (id, dados, callback) => {

    const { nome, descricao, preco, ativo } = dados;
    const opcionais = CAMPOS_OPCIONAIS.filter((campo) => dados[campo] !== undefined);

    const query = `
        UPDATE produtos
        SET nome = ?, descricao = ?, preco = ?, ${opcionais.map((campo) => `${campo} = ?, `).join('')}ativo = ?
        WHERE id = ?
    `;

    db.query(query, [nome, descricao, preco, ...opcionais.map((campo) => dados[campo]), ativo, id], callback);
};

//
// ===============================
// DELETAR
// ===============================
/** Categorias de produto, na ordem da grade (as 7 primeiras vão para a home). */
exports.listarCategorias = (callback) => {
    db.query('SELECT id, nome, slug FROM categorias_produto ORDER BY ordem, id', callback);
};

/** Categoria { id, slug } pelo id (null se não existe). */
exports.categoriaPorId = (id, callback) => {
    db.query('SELECT id, slug FROM categorias_produto WHERE id = ? LIMIT 1', [id], (err, linhas) => (err ? callback(err) : callback(null, linhas[0] ?? null)));
};

exports.delete = (id, callback) => {
    db.query('DELETE FROM produtos WHERE id = ?', [id], callback);
};

//
// ===============================
// SALVAR IMAGENS
// ===============================
exports.saveImagens = (imagens, callback) => {

    if (!imagens || imagens.length === 0) {
        return callback(new Error('Nenhuma imagem informada.'));
    }

    const produtoId = imagens[0].produto_id;

    const queryVerificar = `
        SELECT COUNT(*) AS total
        FROM produtoimagens
        WHERE produto_id = ?
    `;

    db.query(queryVerificar, [produtoId], (err, results) => {
        if (err) return callback(err);

        const produtoJaTemImagens = results[0].total > 0;

        const values = imagens.map((img, index) => [
            img.produto_id,
            img.caminho,
            !produtoJaTemImagens && index === 0 ? 1 : 0
        ]);

        const queryInsert = `
            INSERT INTO produtoimagens
            (produto_id, caminho, principal)
            VALUES ?
        `;

        db.query(queryInsert, [values], callback);
    });
};

//
// ===============================
// PRODUTOS DO LOJISTA (TODOS)
// ===============================
exports.getByLojaId = (lojaId, callback) => {

    const query = `
        SELECT 
            p.id AS produto_id,
            p.nome AS produto_nome,
            p.descricao,
            p.preco,
            p.preco_promocional,
            DATE_FORMAT(p.promocao_ate, '%Y-%m-%d') AS promocao_ate,
            ${promocaoVigenteSql('p.')} AS promocao_vigente,
            p.estoque,
            p.ativo,
            p.categoria_id,
            p.sku,
            ${fichaSql('p.')},
            p.loja_id,

            l.id AS loja_id,
            l.nome_fantasia AS loja_nome,
            l.imagem AS loja_logo,

            pi.id AS imagem_id,
            pi.caminho AS imagem_caminho,
            pi.principal AS imagem_principal

        FROM produtos p
        JOIN lojas l ON l.id = p.loja_id
        LEFT JOIN produtoimagens pi ON pi.produto_id = p.id
        WHERE p.loja_id = ?
        ORDER BY p.id DESC
    `;

    db.query(query, [lojaId], (err, results) => {
        if (err) return callback(err);
        callback(null, agruparProdutos(results));
    });
};

//
// ===============================
// PRODUTOS ATIVOS DA LOJA (CLIENTE)
// ===============================
exports.getAtivosByLojaId = (lojaId, callback) => {

    const query = `
        SELECT 
            p.id AS produto_id,
            p.nome AS produto_nome,
            p.descricao,
            ${camposPrecoSql('p.')},
            p.estoque,
            p.ativo,
            p.loja_id,

            l.id AS loja_id,
            l.nome_fantasia AS loja_nome,
            l.imagem AS loja_logo,

            pi.id AS imagem_id,
            pi.caminho AS imagem_caminho,
            pi.principal AS imagem_principal

        FROM produtos p
        JOIN lojas l ON l.id = p.loja_id AND l.ativo = 1
        LEFT JOIN produtoimagens pi ON pi.produto_id = p.id
        WHERE p.loja_id = ?
          AND ${produtoNaVitrineSql('p.')}
        ORDER BY p.id DESC
    `;

    db.query(query, [lojaId], (err, results) => {
        if (err) return callback(err);

        callback(null, agruparProdutos(results));
    });
};

//
// ===============================
// PRODUTOS DISTRIBUIDORAS
// ===============================
exports.getProdutosDistribuidoras = (callback) => {

    const query = `
        SELECT p.*
        FROM produtos p
        JOIN lojas l ON p.loja_id = l.id
        JOIN usuarios u ON l.usuario_id = u.id
        WHERE u.tipo = 'distribuidora'
    `;

    db.query(query, callback);
};


//
// ===============================
// BUSCAR IMAGEM POR ID E PRODUTO
// ===============================
exports.getImagemById = (imagemId, produtoId, callback) => {

    const query = `
        SELECT id, produto_id, caminho, principal
        FROM produtoimagens
        WHERE id = ? AND produto_id = ?
        LIMIT 1
    `;

    db.query(query, [imagemId, produtoId], (err, results) => {
        if (err) return callback(err);

        callback(null, results.length ? results[0] : null);
    });
};

//
// ===============================
// CONTAR IMAGENS DO PRODUTO
// ===============================
exports.countImagensByProduto = (produtoId, callback) => {

    const query = `
        SELECT COUNT(*) AS total
        FROM produtoimagens
        WHERE produto_id = ?
    `;

    db.query(query, [produtoId], (err, results) => {
        if (err) return callback(err);

        callback(null, results[0].total);
    });
};

//
// ===============================
// DEFINIR OUTRA IMAGEM COMO PRINCIPAL
// ===============================
exports.definirOutraPrincipal = (produtoId, imagemIdIgnorada, callback) => {

    const query = `
        UPDATE produtoimagens
        SET principal = 1
        WHERE produto_id = ?
          AND id != ?
        ORDER BY id ASC
        LIMIT 1
    `;

    db.query(query, [produtoId, imagemIdIgnorada], callback);
};

//
// ===============================
// DEFINIR IMAGEM PRINCIPAL
// ===============================
exports.definirImagemPrincipal = (produtoId, imagemId, callback) => {

    db.beginTransaction((err) => {
        if (err) return callback(err);

        const removerPrincipal = `
            UPDATE produtoimagens
            SET principal = 0
            WHERE produto_id = ?
        `;

        db.query(removerPrincipal, [produtoId], (err) => {

            if (err) {
                return db.rollback(() => callback(err));
            }

            const definirPrincipal = `
                UPDATE produtoimagens
                SET principal = 1
                WHERE id = ?
                  AND produto_id = ?
            `;

            db.query(
                definirPrincipal,
                [imagemId, produtoId],
                (err, result) => {

                    if (err) {
                        return db.rollback(() => callback(err));
                    }

                    // Proteção: nenhuma imagem correspondente foi encontrada.
                    if (result.affectedRows === 0) {
                        return db.rollback(() => {
                            const erro = new Error(
                                "Imagem não encontrada para este produto."
                            );

                            erro.status = 404;

                            callback(erro);
                        });
                    }

                    db.commit((err) => {

                        if (err) {
                            return db.rollback(() => callback(err));
                        }

                        callback(null, result);
                    });
                }
            );
        });
    });
};

//
// ===============================
// DELETAR IMAGEM
// ===============================
exports.deleteImagem = (imagemId, produtoId, callback) => {

    const query = `
        DELETE FROM produtoimagens
        WHERE id = ? AND produto_id = ?
    `;

    db.query(query, [imagemId, produtoId], callback);
};

//
// ===============================
// FUNÇÃO AUXILIAR
// ===============================
function agruparProdutos(results) {

    const produtosMap = {};

    results.forEach(row => {

        if (!produtosMap[row.produto_id]) {
            produtosMap[row.produto_id] = {
                id: row.produto_id,
                nome: row.produto_nome,
                descricao: row.descricao,
                preco: row.preco,
                estoque: row.estoque,
                ativo: row.ativo,
                loja_id: row.loja_id,
                imagens: [],
                loja: {
                    id: row.loja_id,
                    nome: row.loja_nome,
                    logo: row.loja_logo
                }
            };
            // Vitrines: preço normal durante a promoção (para o "de R$ X por R$ Y").
            if (row.preco_original !== undefined) produtosMap[row.produto_id].preco_original = row.preco_original;
            // Lista do lojista: a promoção como ele cadastrou e se está valendo hoje.
            if (row.preco_promocional !== undefined) {
                Object.assign(produtosMap[row.produto_id], {
                    preco_promocional: row.preco_promocional,
                    promocao_ate: row.promocao_ate,
                    promocao_vigente: Number(row.promocao_vigente) === 1
                });
            }
            // Lista do lojista: a categoria (null nos produtos cadastrados antes das categorias).
            if (row.categoria_id !== undefined) produtosMap[row.produto_id].categoria_id = row.categoria_id;
            // Página do produto: o nome e o slug da categoria (o slug escolhe os campos da ficha).
            if (row.categoria_slug !== undefined) {
                produtosMap[row.produto_id].categoria = row.categoria_slug ? { nome: row.categoria_nome, slug: row.categoria_slug } : null;
            }
            // Lista do lojista: o código interno.
            if (row.sku !== undefined) produtosMap[row.produto_id].sku = row.sku;
            // Página do produto e lista do lojista: a ficha técnica.
            if (row.ficha !== undefined) {
                for (const campo of CAMPOS_FICHA) produtosMap[row.produto_id][campo] = row[campo];
                produtosMap[row.produto_id].ficha = fichaDoBanco(row.ficha);
            }
            // Só a consulta de um produto (getById) traz se a loja faz entrega e recebe online.
            if (row.loja_entrega_ativa !== undefined) {
                produtosMap[row.produto_id].loja.entrega_ativa = Number(row.loja_entrega_ativa) === 1;
            }
            if (row.loja_recebe_online !== undefined) {
                produtosMap[row.produto_id].loja.recebe_online = Number(row.loja_recebe_online) === 1;
            }
            if (row.loja_ativa !== undefined) {
                produtosMap[row.produto_id].loja.ativa = Number(row.loja_ativa) === 1;
            }
        }

        if (row.imagem_id) {
            produtosMap[row.produto_id].imagens.push({
                id: row.imagem_id,
                caminho: row.imagem_caminho,
                principal: row.imagem_principal
            });
        }
    });

    Object.values(produtosMap).forEach(produto => {
        produto.imagens.sort((a, b) => b.principal - a.principal);
    });

    return Object.values(produtosMap);
}

//
// ===============================
// VERIFICAR SE EXISTE POR ID
// ===============================
exports.existePorId = (id, callback) => {

    const sql = `
        SELECT id
        FROM produtos
        WHERE
            id = ?
            AND ativo = 1
        LIMIT 1
    `;

    db.query(
        sql,
        [id],
        callback
    );
};