const fs = require('fs');
const path = require('path');
const produtosModel = require('../Models/produtosModel');
const { marcarMaisVendidos } = require('../Services/maisVendidosService');
const r2Storage = require('../Services/r2Storage');
const { adicionarImagensAoProduto } = require('../Services/imagensCatalogoService');
const { responderErroInterno, responderErroDoServico } = require('../utils/erroInterno');
const { fichaComumDoProduto, produtoNovoParaGravar, promocaoParaGravar, validarProduto } = require('../utils/validarCatalogo');
const { normalizarFicha } = require('../utils/fichaTecnica');
const { CAMPOS_POR_CATEGORIA, ESPECIES_CAMPO, UNIDADES_CONTEUDO, camposDoProduto } = require('../Config/fichaTecnica');
const { filtrosProdutos } = require('../utils/filtrosCatalogo');


//
// ===============================
// LISTAR TODOS (uso interno/admin)
// ===============================
exports.listarProdutos = (req, res) => {

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;

    if (
        !Number.isInteger(page) ||
        page < 1 ||
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 100
    ) {
        return res.status(400).json({
            mensagem: "Parâmetros de paginação inválidos."
        });
    }

    const filtros = filtrosProdutos(req.query);
    if (filtros.erro) {
        return res.status(400).json({ mensagem: filtros.erro });
    }

    produtosModel.getPaginados(
        page,
        limit,
        filtros,
        (err, resultado) => {

            if (err) {
                return responderErroInterno(res, err, "produtosController.listarProdutos");
            }

            // Selo "Mais vendido" nos produtos da página.
            marcarMaisVendidos(resultado.dados)
                .then((dados) => res.json({ ...resultado, dados }));

        }
    );

};

//
// ===============================
// BUSCAR PRODUTO POR ID (PÚBLICO)
// Cliente só vê se estiver ativo
// ===============================
exports.getProduto = (req, res) => {
    const id = req.params.id;

    produtosModel.getById(id, (err, produto) => {
        if (err) return responderErroInterno(res, err, "produtosController.getProduto");
        if (!produto) {
            return res.status(404).json({ mensagem: 'Produto não encontrado.' });
        }

        // Produto inativo ou de loja suspensa/não aprovada: cliente não pode ver
        if (produto.ativo !== 1 || produto.loja?.ativa === false) {
            return res.status(404).json({ mensagem: 'Produto não disponível.' });
        }

        marcarMaisVendidos([produto]).then(([marcado]) => res.json(marcado));
    });
};

//
// ===============================
// CRIAR PRODUTO (LOJISTA)
// ===============================
/** Categorias de produto (público): { id, nome, slug }, na ordem da grade da home. */
exports.listarCategorias = (req, res) => {
    produtosModel.listarCategorias((err, categorias) => {
        if (err) return responderErroInterno(res, err, "produtosController.listarCategorias");
        res.json(categorias);
    });
};

/** Campos da ficha técnica (público): unidades do conteúdo, espécies e os campos de cada categoria. */
exports.camposFichaTecnica = (req, res) => {
    res.json({ unidades: UNIDADES_CONTEUDO, especies: ESPECIES_CAMPO, porCategoria: CAMPOS_POR_CATEGORIA });
};

/** SKU repetido na loja (índice único loja_id + sku). */
const SKU_REPETIDO = 'Já existe um produto com esse código interno (SKU) na sua loja.';
const skuRepetido = (err) => err?.code === 'ER_DUP_ENTRY';

/** Segue com a categoria { id, slug } se ela existe (sem categoria, segue com null). */
function carregarCategoria(res, categoriaId, contexto, seguir) {
    if (categoriaId === undefined || categoriaId === null) return seguir(null);
    produtosModel.categoriaPorId(Number(categoriaId), (err, categoria) => {
        if (err) return responderErroInterno(res, err, contexto);
        if (!categoria) return res.status(400).json({ mensagem: 'Categoria inválida.' });
        return seguir(categoria);
    });
}

/** Ficha da categoria pronta para gravar (texto JSON) ou { erro }. */
function fichaParaGravar(ficha, categoria) {
    const resultado = normalizarFicha(ficha, camposDoProduto(categoria?.slug));
    return resultado.erro ? resultado : { ficha: JSON.stringify(resultado.ficha) };
}

exports.criarProduto = (req, res) => {

    const loja_id = req.usuario.loja_id;

    if (!loja_id) {
        return res.status(403).json({ mensagem: 'Loja não identificada.' });
    }

    // Confere o básico (e o formato da categoria) antes de ir ao banco buscar a categoria.
    const problema = validarProduto(req.body);
    if (problema) {
        return res.status(400).json({ mensagem: problema });
    }

    carregarCategoria(res, req.body.categoria_id, "produtosController.criarProduto", (categoria) => {
        const { produto, erro } = produtoNovoParaGravar(req.body, categoria);
        if (erro) return res.status(400).json({ mensagem: erro });

        produtosModel.create({ ...produto, loja_id }, (err, result) => { // loja vem do token
            if (skuRepetido(err)) return res.status(409).json({ mensagem: SKU_REPETIDO });
            if (err) return responderErroInterno(res, err, "produtosController.criarProduto");

            res.status(201).json({
                mensagem: 'Produto criado com sucesso!',
                id: result.insertId
            });
        });
    });
};

//
// ===============================
// ATUALIZAR PRODUTO (SÓ DONO)
// ===============================
exports.atualizarProduto = (req, res) => {

    const produtoId = req.params.id;
    const loja_id = req.usuario.loja_id;

    // Sem "estoque" no corpo, o estoque atual fica como está (as vendas podem tê-lo mudado
    // desde que a tela do lojista foi aberta).
    const problema = validarProduto(req.body, { exigirEstoque: false, exigirCategoria: false });
    if (problema) {
        return res.status(400).json({ mensagem: problema });
    }
    const comum = fichaComumDoProduto(req.body, { cadastro: false });
    if (comum.erro) {
        return res.status(400).json({ mensagem: comum.erro });
    }
    // Sem ficha (ou nula, como num produto antigo ativado/desativado na lista): mantém a atual.
    const fichaEnviada = req.body.ficha !== undefined && req.body.ficha !== null;

    produtosModel.getById(produtoId, (err, produto) => {

        if (err) return responderErroInterno(res, err, "produtosController.atualizarProduto");
        if (!produto) {
            return res.status(404).json({ mensagem: 'Produto não encontrado.' });
        }

        if (produto.loja_id !== loja_id) {
            return res.status(403).json({ mensagem: 'Você não pode alterar este produto.' });
        }

        // Produto sem foto (como os importados por planilha) só entra na vitrine depois de ganhar uma.
        if (produto.ativo !== 1 && Number(req.body.ativo) === 1 && produto.imagens.length === 0) {
            return res.status(400).json({ mensagem: 'Adicione uma foto ao produto antes de ativá-lo.' });
        }

        const { nome, descricao, preco, estoque, ativo } = req.body;
        // Sem categoria (ou vazia, como num produto antigo ativado/desativado na lista): mantém a atual.
        const categoria_id = [undefined, null, ''].includes(req.body.categoria_id) ? undefined : Number(req.body.categoria_id);
        const dados = { nome, descricao, preco, estoque, ativo, ...promocaoParaGravar(req.body), categoria_id, ...comum.dados };
        // A ficha segue a categoria nova (se veio) ou a atual do produto.
        const categoriaDaFicha = categoria_id ?? (fichaEnviada ? produto.categoria_id : undefined);

        carregarCategoria(res, categoriaDaFicha, "produtosController.atualizarProduto", (categoria) => {
            if (fichaEnviada) {
                const ficha = fichaParaGravar(req.body.ficha, categoria);
                if (ficha.erro) return res.status(400).json({ mensagem: ficha.erro });
                dados.ficha = ficha.ficha;
            }

            produtosModel.update(produtoId, dados, (err) => {
                if (skuRepetido(err)) return res.status(409).json({ mensagem: SKU_REPETIDO });
                if (err) return responderErroInterno(res, err, "produtosController.atualizarProduto");

                res.status(200).json({ mensagem: 'Produto atualizado com sucesso!' });
            });
        });
    });
};

//
// ===============================
// DELETAR PRODUTO (SÓ DONO)
// ===============================
exports.deletarProduto = (req, res) => {

    const produtoId = req.params.id;
    const lojaId = req.usuario.loja_id;

    produtosModel.getById(produtoId, (err, produto) => {

        if (err) return responderErroInterno(res, err, "produtosController.deletarProduto");
        if (!produto) {
            return res.status(404).json({ mensagem: 'Produto não encontrado.' });
        }

        if (produto.loja_id !== lojaId) {
            return res.status(403).json({ mensagem: 'Você não pode deletar este produto.' });
        }

        produtosModel.delete(produtoId, (err) => {
            if (err) return responderErroInterno(res, err, "produtosController.deletarProduto");

            res.status(200).json({ mensagem: 'Produto deletado com sucesso!' });
        });
    });
};

//
// ===============================
// UPLOAD DE IMAGENS (SÓ DONO)
// ===============================
exports.uploadImagensProduto = async (req, res) => {

    const produtoId = req.params.id;
    const lojaId = req.usuario.loja_id;

    produtosModel.getById(produtoId, async (err, produto) => {

        if (err) {
            console.error('Falha ao buscar produto para upload de imagens:', err.code || 'DATABASE_ERROR');
            return res.status(500).json({ mensagem: 'Não foi possível validar o produto.' });
        }
        if (!produto) {
            return res.status(404).json({ mensagem: 'Produto não encontrado.' });
        }

        if (produto.loja_id !== lojaId) {
            return res.status(403).json({ mensagem: 'Você não pode alterar imagens deste produto.' });
        }

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ mensagem: 'Nenhuma imagem enviada.' });
        }

        try {
            const imagens = await adicionarImagensAoProduto(produtoId, req.files);
            return res.status(200).json({ mensagem: 'Imagens atualizadas com sucesso!', imagens });
        } catch (erro) {
            return responderErroDoServico(res, erro, 'produtosController.uploadImagensProduto', 'Não foi possível enviar as imagens.');
        }
    });
};

//
// ===============================
// DEFINIR IMAGEM PRINCIPAL (SÓ DONO)
// ===============================
exports.definirImagemPrincipal = (req, res) => {

    const produtoId = req.params.produtoId;
    const imagemId = req.params.imagemId;
    const lojaId = req.usuario.loja_id;

    // 1) Busca o produto
    produtosModel.getById(produtoId, (err, produto) => {

        if (err) {
            return responderErroInterno(res, err, "produtosController.definirImagemPrincipal");
        }

        if (!produto) {
            return res.status(404).json({
                mensagem: 'Produto não encontrado.'
            });
        }

        // 2) Valida se o produto pertence ao lojista
        if (produto.loja_id !== lojaId) {
            return res.status(403).json({
                mensagem: 'Você não pode alterar imagens deste produto.'
            });
        }

        // 3) Valida se a imagem pertence ao produto
        produtosModel.getImagemById(
            imagemId,
            produtoId,
            (err, imagem) => {

                if (err) {
                    return responderErroInterno(res, err, "produtosController.definirImagemPrincipal");
                }

                if (!imagem) {
                    return res.status(404).json({
                        mensagem: 'Imagem não encontrada para este produto.'
                    });
                }

                // 4) Se já for principal, não precisa executar UPDATE
                if (imagem.principal === 1) {
                    return res.status(200).json({
                        mensagem: 'Esta imagem já é a principal.'
                    });
                }

                // 5) Executa troca atômica da principal
                produtosModel.definirImagemPrincipal(
                    produtoId,
                    imagemId,
                    (err) => {

                        if (err) {
                            return responderErroDoServico(res, err, 'produtosController.definirImagemPrincipal', 'Erro ao definir imagem principal.');
                        }

                        return res.status(200).json({
                            mensagem: 'Imagem principal alterada com sucesso!'
                        });
                    }
                );
            }
        );
    });
};

//
// ===============================
// DELETAR IMAGEM DO PRODUTO (SÓ DONO)
// ===============================
exports.deletarImagemProduto = (req, res) => {

    const produtoId = req.params.produtoId;
    const imagemId = req.params.imagemId;
    const lojaId = req.usuario.loja_id;

    // 1) Busca o produto
    produtosModel.getById(produtoId, (err, produto) => {

        if (err) return responderErroInterno(res, err, "produtosController.deletarImagemProduto");

        if (!produto) {
            return res.status(404).json({
                mensagem: 'Produto não encontrado.'
            });
        }

        // 2) Confirma que o produto pertence ao lojista
        if (produto.loja_id !== lojaId) {
            return res.status(403).json({
                mensagem: 'Você não pode alterar imagens deste produto.'
            });
        }

        // 3) Busca a imagem dentro do produto informado
        produtosModel.getImagemById(
            imagemId,
            produtoId,
            (err, imagem) => {

                if (err) {
                    return responderErroInterno(res, err, "produtosController.deletarImagemProduto");
                }

                if (!imagem) {
                    return res.status(404).json({
                        mensagem: 'Imagem não encontrada para este produto.'
                    });
                }

                // 4) Conta quantas imagens o produto possui
                produtosModel.countImagensByProduto(
                    produtoId,
                    (err, total) => {

                        if (err) {
                            return responderErroInterno(res, err, "produtosController.deletarImagemProduto");
                        }

                        // MVP: produto deve manter pelo menos uma imagem
                        if (total <= 1) {
                            return res.status(400).json({
                                mensagem: 'O produto deve possuir pelo menos uma imagem.'
                            });
                        }

                        // 5) Função que efetivamente exclui a imagem
                        const excluirImagem = () => {

                            produtosModel.deleteImagem(
                                imagemId,
                                produtoId,
                                (err, result) => {

                                    if (err) {
                                        return responderErroInterno(res, err, "produtosController.deletarImagemProduto");
                                    }

                                    if (result.affectedRows === 0) {
                                        return res.status(404).json({
                                            mensagem: 'Imagem não encontrada.'
                                        });
                                    }

                                    // Converte /uploads/arquivo.jpg em caminho físico do projeto
                                    const storageTarget = r2Storage.getStorageTarget(imagem.caminho);
                                    if (storageTarget?.type === 'r2') {
                                        r2Storage.deleteByKey(storageTarget.key)
                                            .then(() => res.status(200).json({ mensagem: 'Imagem removida com sucesso!' }))
                                            .catch((storageError) => {
                                                console.error('Falha ao remover imagem do R2:', storageError?.name || 'R2_DELETE_ERROR');
                                                return res.status(500).json({ mensagem: 'Não foi possível remover o arquivo da imagem.' });
                                            });
                                        return;
                                    }

                                    if (storageTarget?.type !== 'local') {
                                        return res.status(200).json({ mensagem: 'Imagem removida com sucesso!' });
                                    }
                                    const caminhoFisico = path.join(__dirname, '..', 'uploads', storageTarget.filename);

                                    // Remove o arquivo físico
                                    fs.unlink(caminhoFisico, (err) => {

                                        if (err && err.code !== 'ENOENT') {
                                            // O registro já foi excluído do banco.
                                            // Não retornamos erro ao cliente para não informar
                                            // que a exclusão falhou quando ela já ocorreu no banco.
                                            console.error(
                                                'Erro ao remover arquivo físico da imagem:',
                                                err.code || 'LOCAL_FILE_ERROR'
                                            );
                                        }

                                        return res.status(200).json({
                                            mensagem: 'Imagem removida com sucesso!'
                                        });
                                    });
                                }
                            );
                        };

                        // 6) Se for principal, promove outra antes de excluir
                        if (imagem.principal === 1) {

                            produtosModel.definirOutraPrincipal(
                                produtoId,
                                imagemId,
                                (err) => {

                                    if (err) {
                                        return responderErroInterno(res, err, "produtosController.deletarImagemProduto");
                                    }

                                    excluirImagem();
                                }
                            );

                        } else {
                            excluirImagem();
                        }
                    }
                );
            }
        );
    });
};

//
// ===============================
// LISTAR PRODUTOS DO LOJISTA
// ===============================
exports.listarMeusProdutos = (req, res) => {

    const lojaId = req.usuario.loja_id;

    if (!lojaId) {
        return res.status(403).json({ mensagem: 'Loja não identificada.' });
    }

    produtosModel.getByLojaId(lojaId, (err, produtos) => {
        if (err) return responderErroInterno(res, err, "produtosController.listarMeusProdutos");
        res.json(produtos);
    });
};

//
// ===============================
// LISTAR PRODUTOS DE UMA LOJA (PÚBLICO)
// Cliente só vê ativos
// ===============================
exports.listarProdutosPorLoja = (req, res) => {

    

    const loja_id = req.params.id;

    produtosModel.getAtivosByLojaId(loja_id, (err, produtos) => {
        if (err) return responderErroInterno(res, err, "produtosController.listarProdutosPorLoja");
        marcarMaisVendidos(produtos).then((marcados) => res.json(marcados));
    });
};

//
// ===============================
// LISTAR PRODUTOS DE DISTRIBUIDORAS
// (para lojista comprar)
// ===============================
exports.listarProdutosDistribuidoras = (req, res) => {

    produtosModel.getProdutosDistribuidoras((err, produtos) => {
        if (err) return responderErroInterno(res, err, "produtosController.listarProdutosDistribuidoras");
        res.json(produtos);
    });
};

