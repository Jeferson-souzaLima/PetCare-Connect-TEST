-- Categorias de produto (grade de categorias da home e campo no cadastro do lojista).
-- A grade da home mostra as 7 primeiras pela ordem; "Acessórios" (8ª) aparece em "Mais categorias".
-- produtos.categoria_id é opcional no banco: os produtos já cadastrados ficam sem categoria
-- até o lojista escolher uma. A API exige a categoria nos produtos novos.
-- Execute uma única vez no banco petcare, depois do backup e ANTES do deploy do backend.
-- O backend atual continua funcionando com a tabela e a coluna novas.

CREATE TABLE categorias_produto (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(60) NOT NULL,
    slug VARCHAR(60) NOT NULL UNIQUE,
    ordem SMALLINT NOT NULL DEFAULT 0
);

ALTER TABLE produtos
    ADD COLUMN categoria_id INT NULL DEFAULT NULL,
    ADD KEY idx_produtos_categoria (categoria_id),
    ADD CONSTRAINT fk_produtos_categoria
        FOREIGN KEY (categoria_id) REFERENCES categorias_produto (id)
        ON DELETE SET NULL;

INSERT INTO categorias_produto (nome, slug, ordem) VALUES
    ('Rações', 'racoes', 1),
    ('Petiscos', 'petiscos', 2),
    ('Higiene e Beleza', 'higiene-beleza', 3),
    ('Saúde Veterinária', 'saude-veterinaria', 4),
    ('Brinquedos', 'brinquedos', 5),
    ('Conforto e Bem-estar', 'conforto-bem-estar', 6),
    ('Higiene Bucal', 'higiene-bucal', 7),
    ('Acessórios', 'acessorios', 8);

-- Reversão (só se for preciso voltar atrás):
--   ALTER TABLE produtos DROP FOREIGN KEY fk_produtos_categoria, DROP KEY idx_produtos_categoria, DROP COLUMN categoria_id;
--   DROP TABLE categorias_produto;
