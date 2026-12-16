-- Ficha técnica de produtos e serviços.
-- Produtos: campos comuns em colunas (marca, conteúdo da embalagem, código de barras, peso e
-- medidas da embalagem) e os campos de cada categoria (espécies, níveis de garantia, tamanho...)
-- no JSON "ficha". Serviços: espécies e portes atendidos, o que está incluso e requisitos no JSON "ficha".
-- A lista de campos e a validação ficam na API (Config/fichaTecnica.js).
-- Tudo é opcional no banco: os produtos e serviços já cadastrados ficam sem ficha até o lojista
-- editar. A API exige marca, conteúdo e espécies nos produtos novos e as espécies nos serviços novos.
-- Execute uma única vez no banco petcare, depois do backup e ANTES do deploy do backend.
-- O backend atual continua funcionando com as colunas novas.

ALTER TABLE produtos
    ADD COLUMN marca VARCHAR(80) NULL DEFAULT NULL,
    ADD COLUMN conteudo_valor DECIMAL(10,2) NULL DEFAULT NULL,
    ADD COLUMN conteudo_unidade ENUM('g', 'kg', 'ml', 'l', 'un') NULL DEFAULT NULL,
    ADD COLUMN codigo_barras VARCHAR(14) NULL DEFAULT NULL,
    ADD COLUMN peso_kg DECIMAL(8,3) NULL DEFAULT NULL,
    ADD COLUMN altura_cm DECIMAL(5,1) NULL DEFAULT NULL,
    ADD COLUMN largura_cm DECIMAL(5,1) NULL DEFAULT NULL,
    ADD COLUMN comprimento_cm DECIMAL(5,1) NULL DEFAULT NULL,
    ADD COLUMN ficha JSON NULL DEFAULT NULL;

ALTER TABLE servicos
    ADD COLUMN ficha JSON NULL DEFAULT NULL;

-- Reversão (só se for preciso voltar atrás):
--   ALTER TABLE produtos DROP COLUMN marca, DROP COLUMN conteudo_valor, DROP COLUMN conteudo_unidade,
--       DROP COLUMN codigo_barras, DROP COLUMN peso_kg, DROP COLUMN altura_cm, DROP COLUMN largura_cm,
--       DROP COLUMN comprimento_cm, DROP COLUMN ficha;
--   ALTER TABLE servicos DROP COLUMN ficha;
