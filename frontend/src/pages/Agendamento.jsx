import { API_URL } from "@/services/apiUrl";
import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import PetModal from "../components/modals/PetModal";
import AgendamentoCabecalho from "../components/agendamento/AgendamentoCabecalho";
import SeletorPet from "../components/agendamento/SeletorPet";
import SeletorDataHorario from "../components/agendamento/SeletorDataHorario";
import SeletorTransporte from "../components/agendamento/SeletorTransporte";
import CampoObservacoes from "../components/agendamento/CampoObservacoes";
import ResumoAgendamento from "../components/agendamento/ResumoAgendamento";
import ConfirmarAgendamento from "../components/agendamento/ConfirmarAgendamento";
import {
  AgendamentoCarregando,
  AgendamentoErro,
} from "../components/agendamento/EstadosAgendamento";
import { useDadosAgendamento } from "../hooks/useDadosAgendamento";
import { useEnderecoEntrega } from "../hooks/useEnderecoEntrega";
import { useFreteEntrega } from "../hooks/useFreteEntrega";
import { dataLocalISO } from "../utils/formatadores";
import { AvisoLojaSemPagamento } from "../components/loja/AvisoLojaSemPagamento";
import { IndicadorEtapas } from "../components/compra/IndicadorEtapas";
import { NavegacaoEtapas } from "../components/compra/NavegacaoEtapas";
import { AvisoEtapaPendente } from "../components/compra/AvisoEtapaPendente";
import { useEtapas } from "../hooks/useEtapas";
import { ETAPAS_AGENDAMENTO, pendenciasAgendamento } from "../utils/etapasCompra";

const PET = 0;
const DATA_HORARIO = 1;
const TRANSPORTE = 2;

/**
 * Agendamento em etapas: pet, data e horário, transporte e revisão. O pagamento só começa na
 * revisão, com todas as etapas completas; a API confere tudo de novo (horário e valor da busca).
 */
export default function Agendamento() {
  const { servicoId, lojaId } = useParams();
  const navigate = useNavigate();

  const {
    loja,
    servico,
    pets,
    carregarPets,
    loading,
    erro,
    setErro,
  } = useDadosAgendamento(lojaId, servicoId);

  const [petSelecionado, setPetSelecionado] = useState("");
  const [data, setData] = useState("");
  const [hora, setHora] = useState("");
  const [transporte, setTransporte] = useState("");
  const [observacoes, setObservacoes] = useState("");

  const [processandoAgendamento, setProcessandoAgendamento] =
    useState(false);

  const [horariosDisponiveis, setHorariosDisponiveis] = useState([]);
  const [carregandoHorarios, setCarregandoHorarios] = useState(false);

  const [showModalPet, setShowModalPet] = useState(false);
  const [petParaEditar, setPetParaEditar] = useState(null);

  // ==========================================================
  // BUSCA E ENTREGA
  // ==========================================================

  // Um valor só (buscar e devolver), calculado pela API para o endereço que a loja recebe.
  const endereco = useEnderecoEntrega();
  const frete = useFreteEntrega({
    lojaId: Number(lojaId),
    ativo: transporte === "com",
    endereco: endereco.escolhido,
  });

  // ==========================================================
  // DATA MÍNIMA
  // ==========================================================

  const dataMinima = dataLocalISO();

  // Com um único pet cadastrado, ele já vem escolhido.
  useEffect(() => {
    if (pets.length === 1) setPetSelecionado((atual) => atual || pets[0].id);
  }, [pets]);

  const pendencias = pendenciasAgendamento({ pet: petSelecionado, data, hora, transporte, frete });
  const etapas = useEtapas(pendencias);

  // ==========================================================
  // CARREGAR HORÁRIOS
  // ==========================================================

  const carregarHorarios = async (dataSelecionada) => {
    if (!dataSelecionada) {
      setHorariosDisponiveis([]);
      return;
    }

    try {
      setCarregandoHorarios(true);
      setHorariosDisponiveis([]);
      setHora("");

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/agenda-lojista/horarios?servico_id=${servicoId}&data=${dataSelecionada}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            data.mensagem ||
            "Não foi possível carregar os horários."
        );
      }

      setHorariosDisponiveis(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Erro ao carregar horários:", error);
      setHorariosDisponiveis([]);
    } finally {
      setCarregandoHorarios(false);
    }
  };

  // O "min" do campo não impede digitar uma data passada; o backend também recusa.
  function alterarData(novaData) {
    setHora("");
    if (novaData && novaData < dataMinima) {
      setData("");
      setHorariosDisponiveis([]);
      return;
    }
    setData(novaData);
    carregarHorarios(novaData);
  }

  // ==========================================================
  // PREÇOS
  // ==========================================================

  const precoServico = Number(servico?.preco || 0);

  const total =
    precoServico +
    (transporte === "com" && frete.pronto ? Number(frete.frete) : 0);

  // ==========================================================
  // AGENDAR
  // ==========================================================

  const handleAgendar = async () => {
    if (!etapas.ultima || etapas.pendenteAntes !== -1) return;

    const buscaEntrega = transporte === "com";

    if (processandoAgendamento) {
      return;
    }

    const pet = pets.find(
      (item) => item.id == petSelecionado
    );

    try {
      setProcessandoAgendamento(true);
      setErro(null);

      // ======================================================
      // 1. CRIAR AGENDAMENTO
      // ======================================================

      const response = await fetch(
        `${API_URL}/agendamentos`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },

          body: JSON.stringify({
            servico_id: Number(servicoId),

            data_inicio: `${data}T${hora}:00`,

            pet_nome: pet ? pet.nome : null,

            observacoes,

            // A API recalcula o valor e recusa se for diferente do que está na tela.
            busca_entrega: buscaEntrega,
            ...(buscaEntrega && {
              endereco: endereco.escolhido,
              frete_confirmado: frete.frete,
              ...(frete.pontoConfirmado && { ponto_confirmado: frete.pontoConfirmado }),
            }),
          }),
        }
      );

      const resultado = await response.json();

      if (!response.ok) {
        if (buscaEntrega && response.status === 409) frete.recalcular();
        throw new Error(
          resultado.message ||
            resultado.mensagem ||
            "Erro ao realizar agendamento."
        );
      }

      const agendamentoId = resultado.id;

      // ======================================================
      // 2. INICIAR PAGAMENTO
      // ======================================================

      const pagamentoResponse = await fetch(
        `${API_URL}/pagamentos/agendamento/${agendamentoId}`,
        {
          method: "POST",

          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );

      const pagamento = await pagamentoResponse.json();

      if (!pagamentoResponse.ok) {
        throw new Error(
          pagamento.message ||
            pagamento.mensagem ||
            "O agendamento foi criado, mas não foi possível preparar o pagamento."
        );
      }

      // ======================================================
      // 3. VALIDAR CHECKOUT
      // ======================================================

      if (!pagamento.checkout_url) {
        throw new Error(
          "O pagamento foi criado, mas o endereço do Mercado Pago não foi recebido."
        );
      }

      // ======================================================
      // 4. REDIRECIONAR
      // ======================================================

      window.location.href = pagamento.checkout_url;
    } catch (error) {
      console.error(
        "Erro no fluxo de agendamento/pagamento:",
        error
      );

      setErro(
        error.message || "Erro ao realizar o agendamento."
      );

      setProcessandoAgendamento(false);
    }
  };

  // ==========================================================
  // ESTADOS DE CARREGAMENTO / ERRO
  // ==========================================================

  if (loading) {
    return <AgendamentoCarregando />;
  }

  if (erro && (!loja || !servico)) {
    return <AgendamentoErro erro={erro} onVoltar={() => navigate(-1)} />;
  }

  // Sem Mercado Pago conectado a loja não recebe o pagamento: o agendamento fica bloqueado.
  const recebeOnline = loja?.recebe_online !== false;

  return (
    <div className="bg-[#EBE9E9] min-h-screen">
      <main className="max-w-3xl mx-auto px-4 py-5 md:py-8">

        {/* VOLTAR */}
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="
            mb-4
            inline-flex
            items-center
            gap-2
            text-sm
            font-semibold
            text-gray-600
            hover:text-[#0E5617]
            transition
          "
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </button>

        <AgendamentoCabecalho loja={loja} servico={servico} />

        {!recebeOnline && <AvisoLojaSemPagamento className="mt-4" />}

        <div className="mt-6">
          <IndicadorEtapas ref={etapas.topoRef} etapas={ETAPAS_AGENDAMENTO} atual={etapas.atual} aoIr={etapas.irPara} />
        </div>

        <div className="[&>section:first-child]:mt-0">
          {etapas.atual === PET && (
            <SeletorPet
              pets={pets}
              petSelecionado={petSelecionado}
              setPetSelecionado={setPetSelecionado}
              onCadastrarPet={() => {
                setPetParaEditar(null);
                setShowModalPet(true);
              }}
            />
          )}

          {etapas.atual === DATA_HORARIO && (
            <SeletorDataHorario
              data={data}
              hora={hora}
              setHora={setHora}
              dataMinima={dataMinima}
              horariosDisponiveis={horariosDisponiveis}
              carregandoHorarios={carregandoHorarios}
              onAlterarData={alterarData}
            />
          )}

          {etapas.atual === TRANSPORTE && (
            <SeletorTransporte
              buscaDisponivel={Boolean(loja?.entrega_ativa)}
              transporte={transporte}
              onSelecionarTransporte={setTransporte}
              endereco={endereco}
              frete={frete}
            />
          )}

          {etapas.ultima && (
            <>
              {etapas.pendenteAntes !== -1 && (
                <AvisoEtapaPendente
                  etapa={ETAPAS_AGENDAMENTO[etapas.pendenteAntes]}
                  mensagem={pendencias[etapas.pendenteAntes]}
                  aoIr={() => etapas.irPara(etapas.pendenteAntes)}
                />
              )}

              <ResumoAgendamento
                pets={pets}
                petSelecionado={petSelecionado}
                data={data}
                hora={hora}
                transporte={transporte}
                endereco={endereco.escolhido}
                precoServico={precoServico}
                frete={frete}
                total={total}
                aoAlterar={etapas.irPara}
              >
                <CampoObservacoes
                  observacoes={observacoes}
                  setObservacoes={setObservacoes}
                />

                <ConfirmarAgendamento
                  processandoAgendamento={processandoAgendamento}
                  habilitado={
                    etapas.pendenteAntes === -1 &&
                    recebeOnline &&
                    !processandoAgendamento
                  }
                  erro={erro}
                  onConfirmar={handleAgendar}
                />
              </ResumoAgendamento>
            </>
          )}
        </div>

        {!etapas.ultima && (
          <NavegacaoEtapas
            etapas={ETAPAS_AGENDAMENTO}
            atual={etapas.atual}
            aviso={etapas.aviso}
            aoContinuar={etapas.continuar}
            aoVoltar={etapas.voltar}
          />
        )}
      </main>

      {/* =======================================================
          MODAL DE PET
      ======================================================= */}

      {showModalPet && (
        <PetModal
          token={localStorage.getItem("token")}
          petExistente={petParaEditar}
          onClose={() => {
            setShowModalPet(false);
            setPetParaEditar(null);
          }}
          onPetSalvo={async (novoPet) => {
            await carregarPets();

            // Cadastro devolve { petId }; na edição a resposta não traz o id, então vale o do pet editado.
            setPetSelecionado(novoPet?.petId ?? petParaEditar?.id ?? "");

            setShowModalPet(false);
            setPetParaEditar(null);
          }}
        />
      )}
    </div>
  );
}
