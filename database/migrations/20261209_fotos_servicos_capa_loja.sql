-- Foto própria do serviço (opcional) e foto de capa da loja (opcional).
-- servicos.imagem: sem ela, o site mostra a logo da loja (lojas.imagem).
-- lojas.capa: aparece no topo da página da loja, atrás da logo; sem ela, fica o fundo verde.
-- Guardam a URL da imagem no R2, como lojas.imagem e pets.imagem.
-- Execute uma única vez no banco petcare, depois do backup e ANTES do deploy do backend
-- (o backend novo lê as duas colunas). O backend atual continua funcionando com elas.
ALTER TABLE servicos ADD COLUMN imagem VARCHAR(255) NULL DEFAULT NULL;
ALTER TABLE lojas ADD COLUMN capa VARCHAR(255) NULL DEFAULT NULL AFTER imagem;
