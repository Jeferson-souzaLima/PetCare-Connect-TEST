/*
 * O que conta como venda nas vitrines e nos números da loja.
 * Pedido vendido: pago e daí em diante (em preparo, pronto, em entrega, entregue).
 * Agendamento realizado: pago (confirmado) e daí em diante (em atendimento, concluído).
 */
const STATUS_PEDIDO_VENDIDO = ['pago', 'em_preparo', 'pronto_para_retirada', 'em_entrega', 'entregue'];
const STATUS_AGENDAMENTO_REALIZADO = ['confirmado', 'em_atendimento', 'concluido'];

module.exports = { STATUS_PEDIDO_VENDIDO, STATUS_AGENDAMENTO_REALIZADO };
