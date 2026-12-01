-- Busca e entrega do pet no agendamento: o cliente pede, a API calcula o valor pela distância
-- (mesma regra do frete dos pedidos), cobra junto com o serviço e a loja vê o endereço da busca.
-- Execute uma única vez no banco petcare, depois do backup e ANTES do deploy do backend.
--   busca_entrega        1 = a loja busca e devolve o pet; 0 = o cliente leva
--   valor_busca_entrega  valor cobrado pela busca e entrega (fica todo com a loja, sem comissão)
--   endereco_busca       endereço do perfil usado na busca (vazio quando o cliente usou a localização atual)
--   latitude_busca/longitude_busca  ponto usado no cálculo, para a loja abrir no mapa
ALTER TABLE agendamentos
    ADD COLUMN busca_entrega TINYINT(1) NOT NULL DEFAULT 0 AFTER observacoes,
    ADD COLUMN valor_busca_entrega DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER busca_entrega,
    ADD COLUMN endereco_busca VARCHAR(255) NULL DEFAULT NULL AFTER valor_busca_entrega,
    ADD COLUMN latitude_busca DECIMAL(10,7) NULL DEFAULT NULL AFTER endereco_busca,
    ADD COLUMN longitude_busca DECIMAL(10,7) NULL DEFAULT NULL AFTER latitude_busca;
