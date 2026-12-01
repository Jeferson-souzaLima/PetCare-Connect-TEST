-- Fuso único: a API e o banco passam a trabalhar no horário de Brasília (Config/fuso.js e db.js).
-- Converte de UTC para Brasília as datas DATETIME que até hoje eram gravadas em UTC (NOW() ou
-- CURRENT_TIMESTAMP com o servidor em UTC).
--
-- Execute UMA ÚNICA VEZ, depois do backup e LOGO APÓS o deploy do backend com o fuso novo.
-- Rodar de novo desloca as datas mais 3 horas.
--
-- Não entram aqui:
--   * agendamentos.data_inicio/data_fim e agenda_bloqueios: já são gravados em Brasília;
--   * colunas TIMESTAMP (pagamentos, agendamentos.created_at, pets...): o MySQL guarda em UTC
--     e converte sozinho para o fuso da sessão.
-- O modo de atualização segura do Workbench recusa UPDATE em todas as linhas; vale só nesta sessão.
SET SQL_SAFE_UPDATES = 0;

START TRANSACTION;

UPDATE pedidos SET
    data_pedido = CONVERT_TZ(data_pedido, '+00:00', 'America/Sao_Paulo'),
    reserva_expira_em = CONVERT_TZ(reserva_expira_em, '+00:00', 'America/Sao_Paulo'),
    cancelado_em = CONVERT_TZ(cancelado_em, '+00:00', 'America/Sao_Paulo');

UPDATE usuarios SET
    data_criacao = CONVERT_TZ(data_criacao, '+00:00', 'America/Sao_Paulo'),
    termos_aceitos_em = CONVERT_TZ(termos_aceitos_em, '+00:00', 'America/Sao_Paulo'),
    senha_reset_expira_em = CONVERT_TZ(senha_reset_expira_em, '+00:00', 'America/Sao_Paulo'),
    email_verificacao_expira_em = CONVERT_TZ(email_verificacao_expira_em, '+00:00', 'America/Sao_Paulo');

UPDATE favoritos SET data_criacao = CONVERT_TZ(data_criacao, '+00:00', 'America/Sao_Paulo');

UPDATE historico_status SET data_status = CONVERT_TZ(data_status, '+00:00', 'America/Sao_Paulo');

UPDATE buscas_realizadas SET created_at = CONVERT_TZ(created_at, '+00:00', 'America/Sao_Paulo');

-- updated_at = updated_at mantém a data da venda (usada nos relatórios) intacta.
UPDATE pagamentos SET
    estorno_pendente_desde = CONVERT_TZ(estorno_pendente_desde, '+00:00', 'America/Sao_Paulo'),
    estorno_ultima_falha_em = CONVERT_TZ(estorno_ultima_falha_em, '+00:00', 'America/Sao_Paulo'),
    updated_at = updated_at
WHERE estorno_pendente_desde IS NOT NULL OR estorno_ultima_falha_em IS NOT NULL;

UPDATE lojas_mercadopago SET
    token_expira_em = CONVERT_TZ(token_expira_em, '+00:00', 'America/Sao_Paulo'),
    updated_at = updated_at;

COMMIT;

SET SQL_SAFE_UPDATES = 1;
