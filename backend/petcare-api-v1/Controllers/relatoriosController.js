const relatoriosModel = require('../Models/relatoriosModel');
const { registrarErroInterno } = require('../utils/erroInterno');
const { calcularLiquido } = require('../Services/comissaoService');
const { agoraNoHorarioDasLojas, adicionarDias, mesAteADataEAnterior } = require('../utils/dataLocal');

const FORMATO_DATA = /^\d{4}-\d{2}-\d{2}$/;
const LIMITE_DIAS_PERIODO = 366;

function dataValida(data) {
    if (typeof data !== 'string' || !FORMATO_DATA.test(data)) return false;
    const [ano, mes, dia] = data.split('-').map(Number);
    const dataUtc = new Date(Date.UTC(ano, mes - 1, dia));
    return dataUtc.getUTCFullYear() === ano
        && dataUtc.getUTCMonth() === mes - 1
        && dataUtc.getUTCDate() === dia;
}

/** Mês atual até hoje, no horário das lojas. */
function periodoPadrao() {
    const { data: hoje } = agoraNoHorarioDasLojas();
    return { dataInicial: `${hoje.slice(0, 8)}01`, dataFinal: hoje };
}

exports.obterRelatorio = async (req, res) => {
    const { data_inicial: dataInicialInformada, data_final: dataFinalInformada } = req.query;

    if (!req.usuario.loja_id) {
        return res.status(400).json({ mensagem: 'Loja não identificada no token.' });
    }

    if ((dataInicialInformada && !dataFinalInformada) || (!dataInicialInformada && dataFinalInformada)) {
        return res.status(400).json({ mensagem: 'Informe data_inicial e data_final juntas.' });
    }

    const periodo = dataInicialInformada ? {
        dataInicial: dataInicialInformada,
        dataFinal: dataFinalInformada
    } : periodoPadrao();

    if (!dataValida(periodo.dataInicial) || !dataValida(periodo.dataFinal)) {
        return res.status(400).json({ mensagem: 'As datas devem seguir o formato AAAA-MM-DD e ser válidas.' });
    }

    if (periodo.dataInicial > periodo.dataFinal) {
        return res.status(400).json({ mensagem: 'data_inicial não pode ser posterior a data_final.' });
    }

    const fimExclusivo = adicionarDias(periodo.dataFinal, 1);
    const diferencaEmDias = (Date.parse(`${fimExclusivo}T00:00:00Z`) - Date.parse(`${periodo.dataInicial}T00:00:00Z`)) / 86400000;
    if (diferencaEmDias > LIMITE_DIAS_PERIODO) {
        return res.status(400).json({ mensagem: `O período máximo para consulta é de ${LIMITE_DIAS_PERIODO} dias.` });
    }

    try {
        const relatorio = await relatoriosModel.obterRelatorioDaLoja(
            req.usuario.loja_id,
            `${periodo.dataInicial} 00:00:00`,
            `${fimExclusivo} 00:00:00`
        );

        const { resumo, devolucoes } = relatorio;
        const pedidosPagos = Number(resumo.pedidos_pagos);
        const centavos = (valor) => Math.round(Number(valor || 0) * 100);
        const reais = (emCentavos) => emCentavos / 100;
        const liquidoProdutos = reais(centavos(resumo.liquido_produtos));

        return res.json({
            periodo: {
                data_inicial: periodo.dataInicial,
                data_final: periodo.dataFinal
            },
            // Pago pelos clientes = itens + frete/busca (um pagamento só). A comissão PetCare é só
            // sobre os itens; a tarifa do Mercado Pago é sobre o total pago, frete incluído.
            resumo_financeiro: {
                pago_pelos_clientes: Number(resumo.receita_total),
                valor_itens: reais(centavos(resumo.receita_total) - centavos(resumo.frete_total)),
                frete_total: Number(resumo.frete_total),
                comissao_total: Number(resumo.comissao_total),
                tarifa_total: Number(resumo.tarifa_total),
                valor_liquido: calcularLiquido(resumo.receita_total, resumo.comissao_total, resumo.tarifa_total),
                liquido_produtos: liquidoProdutos,
                liquido_servicos: reais(centavos(resumo.liquido_servicos)),
                pedidos_pagos: pedidosPagos,
                agendamentos_pagos: Number(resumo.agendamentos_pagos),
                recebido_medio_pedido: pedidosPagos ? reais(Math.round(centavos(liquidoProdutos) / pedidosPagos)) : 0,
                // Vendas ainda sem a tarifa informada pelo Mercado Pago: o líquido delas pode diminuir.
                vendas_sem_tarifa: Number(resumo.vendas_sem_tarifa),
                devolucoes: Number(devolucoes.devolucoes),
                devolvido_total: Number(devolucoes.devolvido_total)
            },
            // Divisão de cada venda: total pago (com frete), tarifa do Mercado Pago, comissão e líquido da loja.
            vendas: relatorio.vendas.map((venda) => ({
                pagamento_id: venda.pagamento_id,
                tipo: venda.tipo_referencia,
                referencia_id: venda.referencia_id,
                status: venda.status,
                data: venda.data,
                valor: Number(venda.valor),
                comissao: venda.valor_comissao === null ? null : Number(venda.valor_comissao),
                tarifa_gateway: venda.tarifa_gateway === null ? null : Number(venda.tarifa_gateway),
                frete: Number(venda.frete || 0),
                valor_liquido: calcularLiquido(venda.valor, venda.valor_comissao, venda.tarifa_gateway)
            })),
            produtos_mais_vendidos: relatorio.produtosMaisVendidos,
            agendamentos_servicos: relatorio.agendamentos
        });
    } catch (erro) {
        registrarErroInterno('relatoriosController: Erro ao gerar relatório do lojista', erro);
        return res.status(500).json({ mensagem: 'Não foi possível gerar o relatório.' });
    }
};

// ===============================
// PAINEL DO LOJISTA (home)
// ===============================

const DIAS_DO_PAINEL = 30;

/** Variação percentual em relação ao período anterior; null quando não há base de comparação. */
function variacao(atual, anterior) {
    if (!anterior) return null;
    return Math.round(((atual - anterior) / anterior) * 1000) / 10;
}

const indicador = (atual, anterior) => ({ atual, anterior, variacao: variacao(atual, anterior) });

exports.obterPainel = async (req, res) => {
    const lojaId = req.usuario.loja_id;
    if (!lojaId) {
        return res.status(400).json({ mensagem: 'Loja não identificada no token.' });
    }

    const { data: hoje, dataHora: agora } = agoraNoHorarioDasLojas();
    const dataInicial = adicionarDias(hoje, -(DIAS_DO_PAINEL - 1));
    const inicioAnterior = adicionarDias(dataInicial, -DIAS_DO_PAINEL);
    const fimExclusivo = adicionarDias(hoje, 1);
    const mes = mesAteADataEAnterior(hoje);
    // As vendas por dia cobrem os 60 dias e também o mês anterior inteiro, para os ganhos do mês.
    const inicioDasVendas = mes.anterior.inicio < inicioAnterior ? mes.anterior.inicio : inicioAnterior;

    try {
        const painel = await relatoriosModel.obterPainelDaLoja(lojaId, {
            inicioAnterior: `${inicioAnterior} 00:00:00`,
            inicioDasVendas: `${inicioDasVendas} 00:00:00`,
            inicio: `${dataInicial} 00:00:00`,
            fim: `${fimExclusivo} 00:00:00`,
            agora,
            hoje
        });

        const porDia = new Map(painel.vendasPorDia.map((linha) => [linha.data, linha]));
        const soma = (linhas, campo) => linhas.reduce((total, linha) => total + Number(linha[campo]), 0);
        const entre = (inicio, fim) => painel.vendasPorDia.filter((linha) => linha.data >= inicio && linha.data <= fim);
        const doPeriodoAnterior = entre(inicioAnterior, adicionarDias(dataInicial, -1));
        const doPeriodoAtual = entre(dataInicial, hoje);
        const centavos = (valor) => Math.round(valor * 100) / 100;

        return res.json({
            periodo: { data_inicial: dataInicial, data_final: hoje },
            indicadores: {
                // ganhos_mes: o que a loja recebe (líquido) do dia 1º até hoje, contra o mesmo trecho do mês anterior.
                ganhos_mes: indicador(
                    centavos(soma(entre(mes.atual.inicio, mes.atual.fim), 'liquido')),
                    centavos(soma(entre(mes.anterior.inicio, mes.anterior.fim), 'liquido'))
                ),
                pedidos: indicador(soma(doPeriodoAtual, 'pedidos'), soma(doPeriodoAnterior, 'pedidos')),
                agendamentos: indicador(Number(painel.agendamentos.atual), Number(painel.agendamentos.anterior)),
                novos_clientes: indicador(Number(painel.novosClientes.atual), Number(painel.novosClientes.anterior))
            },
            vendas_por_dia: Array.from({ length: DIAS_DO_PAINEL }, (_, indice) => {
                const data = adicionarDias(dataInicial, indice);
                return { data, receita: Number(porDia.get(data)?.receita || 0), liquido: Number(porDia.get(data)?.liquido || 0) };
            }),
            proximos_agendamentos: painel.proximosAgendamentos,
            pendencias: {
                pedidos_a_preparar: Number(painel.pendencias.pedidos_a_preparar),
                agendamentos_hoje: Number(painel.pendencias.agendamentos_hoje),
                // Ativos sem estoque: fora da vitrine até a loja repor.
                produtos_sem_estoque: Number(painel.pendencias.produtos_sem_estoque)
            }
        });
    } catch (erro) {
        registrarErroInterno('relatoriosController: Erro ao montar o painel do lojista', erro);
        return res.status(500).json({ mensagem: 'Não foi possível carregar o painel.' });
    }
};
