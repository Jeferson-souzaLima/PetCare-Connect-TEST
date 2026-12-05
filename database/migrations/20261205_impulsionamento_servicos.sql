-- Impulsionamento de serviços: o lojista compra um plano (7 ou 30 dias) pelo Mercado Pago,
-- pago na conta da PetCare. Aprovado o pagamento, o serviço aparece em banner no feed da home
-- e no topo da página Serviços, com o selo "Patrocinado", até a data de fim.
-- Execute uma única vez no banco petcare, depois do backup e ANTES do deploy do backend.
--
-- planos_impulsionamento: planos à venda; para mudar o preço basta um UPDATE (sem deploy).
--   ativo = 0 tira o plano da venda (compras já feitas continuam valendo).
CREATE TABLE planos_impulsionamento (
    id INT NOT NULL AUTO_INCREMENT,
    nome VARCHAR(60) NOT NULL,
    dias INT NOT NULL,
    preco DECIMAL(10,2) NOT NULL,
    ativo TINYINT(1) NOT NULL DEFAULT 1,
    ordem INT NOT NULL DEFAULT 0,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO planos_impulsionamento (nome, dias, preco, ativo, ordem) VALUES
    ('7 dias', 7, 19.90, 1, 1),
    ('30 dias', 30, 59.90, 1, 2);

-- impulsionamentos: cada compra. dias e valor são copiados do plano no momento da compra
-- (mudar o plano depois não altera o que já foi vendido). inicio/fim só depois do pagamento
-- aprovado; se o serviço já estiver impulsionado, o novo período começa quando o atual acaba.
--   status: aguardando_pagamento | pago | recusado | estornado
CREATE TABLE impulsionamentos (
    id INT NOT NULL AUTO_INCREMENT,
    loja_id INT NOT NULL,
    servico_id INT NOT NULL,
    plano_id INT NOT NULL,
    dias INT NOT NULL,
    valor DECIMAL(10,2) NOT NULL,
    status ENUM('aguardando_pagamento', 'pago', 'recusado', 'estornado') NOT NULL DEFAULT 'aguardando_pagamento',
    inicio DATETIME NULL DEFAULT NULL,
    fim DATETIME NULL DEFAULT NULL,
    gateway_payment_id VARCHAR(64) NULL DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_impulsionamentos_vigentes (status, fim),
    KEY idx_impulsionamentos_servico (servico_id),
    KEY idx_impulsionamentos_loja (loja_id),
    CONSTRAINT fk_impulsionamentos_loja FOREIGN KEY (loja_id) REFERENCES lojas (id) ON DELETE CASCADE,
    CONSTRAINT fk_impulsionamentos_servico FOREIGN KEY (servico_id) REFERENCES servicos (id) ON DELETE CASCADE,
    CONSTRAINT fk_impulsionamentos_plano FOREIGN KEY (plano_id) REFERENCES planos_impulsionamento (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
