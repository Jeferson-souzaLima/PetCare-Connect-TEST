-- Preço promocional do produto: o lojista informa um preço menor que o normal e, se quiser,
-- até quando vale. A vitrine e o checkout usam o promocional enquanto ele vale; depois volta ao normal.
-- Execute uma única vez no banco petcare, depois do backup e ANTES do deploy do backend.
--   preco_promocional  preço com desconto (NULL = sem promoção); precisa ser menor que preco
--   promocao_ate       último dia da promoção, inclusive (NULL = vale até o lojista tirar)
ALTER TABLE produtos
    ADD COLUMN preco_promocional DECIMAL(10,2) NULL DEFAULT NULL AFTER preco,
    ADD COLUMN promocao_ate DATE NULL DEFAULT NULL AFTER preco_promocional;
