-- Código interno do produto (SKU), opcional e único dentro de cada loja.
-- Usado na importação por planilha e, no futuro, para atualizar preço e estoque pela planilha.
-- Execute uma única vez no banco petcare, depois do backup e ANTES do deploy do backend.
-- O backend atual continua funcionando com a coluna nova (NULL nos produtos existentes;
-- o índice único aceita vários NULL).

ALTER TABLE produtos
    ADD COLUMN sku VARCHAR(40) NULL DEFAULT NULL,
    ADD UNIQUE KEY uk_produtos_loja_sku (loja_id, sku);

-- Reversão (só se for preciso voltar atrás):
--   ALTER TABLE produtos DROP KEY uk_produtos_loja_sku, DROP COLUMN sku;
