-- Impulsionamento também para produtos: mesmos planos, mesma compra e mesmo pagamento dos
-- serviços. Cada compra passa a ser de um serviço OU de um produto (nunca os dois).
-- Execute uma única vez no banco petcare, depois do backup e ANTES do deploy do backend.
-- As compras de serviços já feitas não mudam, e o backend atual continua funcionando.
ALTER TABLE impulsionamentos
    MODIFY servico_id INT NULL DEFAULT NULL,
    ADD COLUMN produto_id INT NULL DEFAULT NULL AFTER servico_id,
    ADD KEY idx_impulsionamentos_produto (produto_id),
    ADD CONSTRAINT fk_impulsionamentos_produto FOREIGN KEY (produto_id) REFERENCES produtos (id) ON DELETE CASCADE,
    ADD CONSTRAINT chk_impulsionamentos_alvo CHECK ((servico_id IS NULL) <> (produto_id IS NULL));
