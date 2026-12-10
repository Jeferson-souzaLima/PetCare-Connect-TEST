const AgendaConfig = require('../Models/agendaConfigModel');
const AgendaDisponibilidade = require('../Models/agendaDisponibilidadeModel');
const AgendaBloqueios = require('../Models/agendaBloqueiosModel');
const Agendamentos = require('../Models/agendamentosModel');
const Servicos = require('../Models/servicosModel');
const { responderErroInterno, registrarErroInterno } = require('../utils/erroInterno');
const { agoraNoHorarioDasLojas, adicionarDias } = require('../utils/dataLocal');

// ========================
// Configuração da Agenda
// ========================

exports.getConfig = (req, res) => {
    const loja_id  = req.usuario.loja_id;

    AgendaConfig.getByLojaId(loja_id, (err, config) => {
        if (err) return responderErroInterno(res, err, "agendaLojistaController.getConfig");
        if (!config) return res.status(404).json({ message: 'Configuração não encontrada.' });
        res.json(config);
    });
};

exports.createOrUpdateConfig = (req, res) => {
    const loja_id = req.usuario.loja_id;
    const { capacidade_por_horario, dias_limite_agendamento, intervalo_minutos, trabalha_24h } = req.body;

    if (!loja_id) return res.status(400).json({ message: 'ID da loja é obrigatório.' });

    AgendaConfig.getByLojaId(loja_id, (err, existing) => {
        if (err) return responderErroInterno(res, err, "agendaLojistaController.createOrUpdateConfig");

        const data = { loja_id, capacidade_por_horario, dias_limite_agendamento, intervalo_minutos, trabalha_24h };

        if (existing) {
            // Atualiza
            AgendaConfig.update(loja_id, data, (err) => {
                if (err) return responderErroInterno(res, err, "agendaLojistaController.createOrUpdateConfig");
                res.json({ message: 'Configuração atualizada com sucesso.' });
            });
        } else {
            // Cria
            AgendaConfig.create(data, (err) => {
                if (err) return responderErroInterno(res, err, "agendaLojistaController.createOrUpdateConfig");
                res.status(201).json({ message: 'Configuração criada com sucesso.' });
            });
        }
    });
};

// ========================
// Disponibilidade da Agenda
// ========================

exports.getDisponibilidade = (req, res) => {
    const loja_id = req.usuario.loja_id;

    AgendaDisponibilidade.getByLoja(loja_id, (err, horarios) => {
        if (err) return responderErroInterno(res, err, "agendaLojistaController.getDisponibilidade");
        res.json(horarios);
    });
};

exports.createDisponibilidade = (req, res) => {
    const loja_id = req.usuario.loja_id;
    const {
        dia_semana,
        hora_inicio,
        hora_fim,
        intervalo_inicio,
        intervalo_fim
    } = req.body;

    if (!loja_id || dia_semana === undefined || !hora_inicio || !hora_fim) {
        return res.status(400).json({ message: 'Todos os campos são obrigatórios.' });
    }

    if (intervalo_inicio || intervalo_fim) {

        if (!intervalo_inicio || !intervalo_fim) {

            return res.status(400).json({
                message: "Informe início e fim do intervalo."
            });

        }

        if (intervalo_inicio >= intervalo_fim) {

            return res.status(400).json({
                message: "O horário do intervalo é inválido."
            });

        }

        if (
            intervalo_inicio <= hora_inicio ||
            intervalo_fim >= hora_fim
        ) {

            return res.status(400).json({
                message: "O intervalo deve estar dentro do expediente."
            });

        }

    }

    AgendaDisponibilidade.create(
        { loja_id, dia_semana, hora_inicio, hora_fim, intervalo_inicio, intervalo_fim },
        (err, result) => {
            if (err) return responderErroInterno(res, err, "agendaLojistaController.createDisponibilidade");
            res.status(201).json({
                message: 'Disponibilidade criada com sucesso.',
                id: result.insertId
            });
        }
    );
};

exports.deleteDisponibilidade = (req, res) => {
    const { id } = req.params;
    const loja_id = req.usuario.loja_id;

    if (req.usuario.tipo !== 'lojista' || !loja_id) {
        return res.status(403).json({ message: 'Apenas o lojista da loja pode remover.' });
    }

    AgendaDisponibilidade.delete(id, loja_id, (err, result) => {
        if (err) return responderErroInterno(res, err, "agendaLojistaController.deleteDisponibilidade");
        if (!result.affectedRows) return res.status(404).json({ message: 'Disponibilidade não encontrada.' });
        res.json({ message: 'Disponibilidade removida com sucesso.' });
    });
};

// ========================
// Bloqueios da Agenda
// ========================

exports.getBloqueios = (req, res) => {
    const loja_id = req.usuario.loja_id;

    AgendaBloqueios.getByLoja(loja_id, (err, bloqueios) => {
        if (err) return responderErroInterno(res, err, "agendaLojistaController.getBloqueios");
        res.json(bloqueios);
    });
};

exports.createBloqueio = (req, res) => {
    const loja_id = req.usuario.loja_id;
    const { data_inicio, data_fim, motivo } = req.body;

    if (!loja_id || !data_inicio || !data_fim) {
        return res.status(400).json({
            message: 'Campos obrigatórios: data_inicio e data_fim.'
        });
    }

    AgendaBloqueios.create(
        { loja_id, data_inicio, data_fim, motivo },
        (err, result) => {
            if (err) return responderErroInterno(res, err, "agendaLojistaController.createBloqueio");
            res.status(201).json({
                message: 'Bloqueio criado com sucesso.',
                id: result.insertId
            });
        }
    );
};

exports.deleteBloqueio = (req, res) => {
    const { id } = req.params;
    const loja_id = req.usuario.loja_id;

    if (req.usuario.tipo !== 'lojista' || !loja_id) {
        return res.status(403).json({ message: 'Apenas o lojista da loja pode remover.' });
    }

    AgendaBloqueios.delete(id, loja_id, (err, result) => {
        if (err) return responderErroInterno(res, err, "agendaLojistaController.deleteBloqueio");
        if (!result.affectedRows) return res.status(404).json({ message: 'Bloqueio não encontrado.' });
        res.json({ message: 'Bloqueio removido com sucesso.' });
    });
};

exports.getHorariosDisponiveis = async (req, res) => {

    try {

        const { servico_id, data } = req.query;

        if (!servico_id || !data) {
            return res.status(400).json({
                message: "Serviço e data são obrigatórios."
            });
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data))) {
            return res.status(400).json({ message: 'Data inválida.' });
        }

        // Dia que já passou não tem horário; hoje, só os horários que ainda não começaram.
        const { data: hoje, dataHora: agora } = agoraNoHorarioDasLojas();
        if (data < hoje) return res.json([]);
        const horaMinima = data === hoje ? agora.slice(11, 16) : null;

        Servicos.getById(servico_id, async (err, servico) => {

            if (err)
                return responderErroInterno(res, err, "agendaLojistaController.getHorariosDisponiveis");

            if (!servico) {
                return res.status(404).json({
                    message: "Serviço não encontrado."
                });
            }

            const loja_id = servico.loja_id;

            const [ano, mes, dia] = data.split("-").map(Number);

            const diaSemana = new Date(ano, mes - 1, dia).getDay();

            const config = await AgendaConfig.getByLojaIdPromise(loja_id);

            if (!config) {
                return res.status(400).json({
                    message: "Agenda não configurada para esta loja."
                });
            }

            // Mesma regra do agendamento: só até agora + dias_limite_agendamento. Depois disso,
            // nenhum horário (senão o cliente escolhe e o agendamento é recusado).
            const ultimoDia = adicionarDias(hoje, Number(config.dias_limite_agendamento));
            if (data > ultimoDia) return res.json([]);
            const horaMaxima = data === ultimoDia ? agora.slice(11, 16) : null;

            const disponibilidade =
                await AgendaDisponibilidade.getByLojaEDiaPromise(
                    loja_id,
                    diaSemana
                );

            if (!disponibilidade.length) {
                return res.json([]);
            }

            const bloqueios =
                await AgendaBloqueios.getByDataPromise(
                    loja_id,
                    data
                );

            const agendamentos =
                await Agendamentos.getByDataPromise(
                    loja_id,
                    data
                );

            // Cada dia possui apenas um registro de disponibilidade.
            const horario = disponibilidade[0];

            const horarios = [];

            let atual = new Date(`${data}T${horario.hora_inicio}`);
            const fim = new Date(`${data}T${horario.hora_fim}`);
            let intervaloInicio = null;
            let intervaloFim = null;

            if (
                horario.intervalo_inicio &&
                horario.intervalo_fim
            ) {

                intervaloInicio =
                    new Date(`${data}T${horario.intervalo_inicio}`);

                intervaloFim =
                    new Date(`${data}T${horario.intervalo_fim}`);

            }

            while (atual < fim) {

                const horaStr = atual.toTimeString().slice(0, 5);

                if (

                    intervaloInicio &&
                    atual >= intervaloInicio &&
                    atual < intervaloFim

                ) {

                    atual.setMinutes(
                        atual.getMinutes() + config.intervalo_minutos
                    );

                    continue;

                }

                // Quantos agendamentos existem neste horário
                const quantidade = agendamentos.filter(ag =>
                    new Date(ag.data_inicio).toTimeString().slice(0, 5) === horaStr
                ).length;

                // Verifica se existe bloqueio
                const bloqueado = bloqueios.some(b =>
                    new Date(b.data_inicio) <= atual &&
                    new Date(b.data_fim) > atual
                );

                if (
                    !bloqueado &&
                    quantidade < config.capacidade_por_horario &&
                    !(horaMinima && horaStr <= horaMinima) &&
                    !(horaMaxima && horaStr > horaMaxima)
                ) {
                    horarios.push(horaStr);
                }

                atual.setMinutes(
                    atual.getMinutes() + config.intervalo_minutos
                );

            }

            return res.json(horarios);

        });

    } catch (error) {

        responderErroInterno(res, error, "agendaLojistaController.getHorariosDisponiveis - Erro ao gerar horários");

    }

};

exports.deleteDisponibilidadeByLoja = (req, res) => {

    const loja_id = req.usuario.loja_id;

    AgendaDisponibilidade.deleteByLoja(loja_id, (err) => {

        /*
        AgendaDisponibilidade.deleteByLoja(loja_id, (err) => {
            if (err) return responderErroInterno(res, err, "agendaLojistaController.deleteDisponibilidadeByLoja");
            res.json({ message: 'Disponibilidades removidas com sucesso.' });
        });
        */

        if (err) {
            return responderErroInterno(res, err, "agendaLojistaController.deleteDisponibilidadeByLoja - Erro ao apagar disponibilidade");
        }

        res.json({
            message: "Disponibilidades removidas com sucesso."
        });

    });
};

exports.getDatasComAgendamentosConfirmados = (req, res) => {
    const loja_id = req.usuario.loja_id;

    if (!loja_id) {
        return res.status(400).json({
            message: 'Loja não identificada.'
        });
    }

    const { data_inicial, data_final } = req.query;

    if (!data_inicial || !data_final) {
        return res.status(400).json({
            message: 'Data inicial e data final são obrigatórias.'
        });
    }

    const dataInicial = `${data_inicial} 00:00:00`;
    const dataFinal = `${data_final} 00:00:00`;

    Agendamentos.getDatasComAgendamentosConfirmados(
        loja_id,
        dataInicial,
        dataFinal,
        (err, resultados) => {
            if (err) {
                registrarErroInterno('agendaLojistaController: Erro ao buscar datas com agendamentos confirmados', err);

                return res.status(500).json({
                    message: 'Erro ao buscar agendamentos.'
                });
            }

            return res.json(resultados);
        }
    );
};
