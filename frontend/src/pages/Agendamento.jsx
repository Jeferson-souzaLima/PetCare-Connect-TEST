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
import { useFreteEntrega } from "../hooks/useFreteEntrega";
import { dataLocalISO } from "../utils/formatadores";
import { enderecoEmTexto } from "../utils/endereco";
import { AvisoLojaSemPagamento } from "../components/loja/AvisoLojaSemPagamento";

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
    endereco,
    possuiEnderecoPerfil,
    carregandoPerfil,
    coordenadasEntrega,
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
  // FRETE / LOCALIZAÇÃO
  // ==========================================================

  // Um valor só (buscar e devolver), calculado pela API para o local do app ou o da conta.
  const frete = useFreteEntrega({
    lojaId: Number(lojaId),
    ativo: transporte === "com",
    coordenadasConta: coordenadasEntrega,
  });

  // ==========================================================
  // DATA MÍNIMA
  // ==========================================================

  const dataMinima = dataLocalISO();

  // Com um único pet cadastrado, ele já vem escolhido.
  useEffect(() => {
    if (pets.length === 1) setPetSelecionado((atual) => atual || pets[0].id);
  }, [pets]);

  // ==========================================================
  // VALIDAÇÃO
  // ==========================================================

  const formularioValido =
    petSelecionado &&
    data &&
    hora &&
    transporte;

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
      setErro("Escolha uma data a partir de hoje.");
      return;
    }
    setErro(null);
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
    if (!petSelecionado) {
      alert("Selecione o pet.");
      return;
    }

    if (!data || !hora) {
      alert("Selecione uma data e um horário.");
      return;
    }

    if (!transporte) {
      alert("Selecione como será realizado o transporte do pet.");
      return;
    }

    if (transporte === "com" && !frete.pronto) {
      alert(frete.mensagem || "Defina o local da busca e entrega para calcular o valor.");
      return;
    }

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

            // O valor é recalculado pela API a partir da localização.
            busca_entrega: buscaEntrega,
            ...(buscaEntrega && {
              latitude: frete.local.latitude,
              longitude: frete.local.longitude,
              // Calculado pelo endereço da conta: a loja recebe o endereço; senão, o ponto no mapa.
              endereco_busca: ["conta", "perfil"].includes(frete.local.origem) ? enderecoEmTexto(endereco) || null : null,
            }),
          }),
        }
      );

      const resultado = await response.json();

      if (!response.ok) {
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

  const aguardandoEntrega =
    transporte === "com" && !frete.pronto;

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

        <SeletorPet
          pets={pets}
          petSelecionado={petSelecionado}
          setPetSelecionado={setPetSelecionado}
          onCadastrarPet={() => {
            setPetParaEditar(null);
            setShowModalPet(true);
          }}
        />

        <SeletorDataHorario
          data={data}
          hora={hora}
          setHora={setHora}
          dataMinima={dataMinima}
          horariosDisponiveis={horariosDisponiveis}
          carregandoHorarios={carregandoHorarios}
          onAlterarData={alterarData}
        />

        <SeletorTransporte
          buscaDisponivel={Boolean(loja?.entrega_ativa)}
          transporte={transporte}
          onSelecionarTransporte={(opcao) => {
            setTransporte(opcao);
            setErro(null);
          }}
          carregandoPerfil={carregandoPerfil}
          possuiEnderecoPerfil={possuiEnderecoPerfil}
          endereco={endereco}
          frete={frete}
        />

        <CampoObservacoes
          observacoes={observacoes}
          setObservacoes={setObservacoes}
        />

        <ResumoAgendamento
          pets={pets}
          petSelecionado={petSelecionado}
          servico={servico}
          loja={loja}
          data={data}
          hora={hora}
          transporte={transporte}
          observacoes={observacoes}
          precoServico={precoServico}
          frete={frete}
          total={total}
          erro={erro}
        />

        <ConfirmarAgendamento
          processandoAgendamento={processandoAgendamento}
          habilitado={
            formularioValido &&
            recebeOnline &&
            !processandoAgendamento &&
            !aguardandoEntrega
          }
          onConfirmar={handleAgendar}
        />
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
