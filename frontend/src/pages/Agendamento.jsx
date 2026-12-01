import { API_URL } from "@/services/apiUrl";
import React, { useEffect, useState, useCallback } from "react";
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
import { calcularFrete as calcularFreteApi } from "../services/freteService";
import { obterLocalizacaoAtual } from "../utils/localizacao";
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
    setCoordenadasEntrega,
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

  const [frete, setFrete] = useState(0);
  // Só com o valor calculado pela API a busca e entrega pode ser confirmada.
  const [freteCalculado, setFreteCalculado] = useState(false);
  const [calculandoFrete, setCalculandoFrete] = useState(false);
  const [usandoLocalizacao, setUsandoLocalizacao] = useState(false);
  const [usouLocalizacaoAtual, setUsouLocalizacaoAtual] = useState(false);
  const [mensagemLocalizacao, setMensagemLocalizacao] = useState("");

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
  // LOCALIZAÇÃO ATUAL
  // ==========================================================

  async function usarLocalizacaoAtual() {
    setUsandoLocalizacao(true);
    setMensagemLocalizacao("");
    setErro(null);

    try {
      const coordenadas = await obterLocalizacaoAtual();

      setCoordenadasEntrega(coordenadas);
      setUsouLocalizacaoAtual(true);

      setMensagemLocalizacao(
        "Localização atual definida para o cálculo da busca e entrega."
      );
    } catch (error) {
      console.error("Erro ao obter localização:", error);

      setErro(
        "Não foi possível obter sua localização. Permita o acesso à localização no navegador."
      );
    } finally {
      setUsandoLocalizacao(false);
    }
  }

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
  // CALCULAR FRETE REAL
  // ==========================================================

  const calcularFrete = useCallback(async () => {
    setFrete(0);
    setFreteCalculado(false);

    if (
      transporte !== "com" ||
      !lojaId ||
      !coordenadasEntrega?.latitude ||
      !coordenadasEntrega?.longitude
    ) {
      setCalculandoFrete(false);
      return;
    }

    try {
      setCalculandoFrete(true);
      setErro(null);

      const resultado = await calcularFreteApi({
        lojaId: Number(lojaId),
        latitude: coordenadasEntrega.latitude,
        longitude: coordenadasEntrega.longitude,
      });

      setFrete(resultado.frete);
      setFreteCalculado(true);
    } catch (error) {
      // Fora do raio ou loja sem entrega (4xx) é regra de negócio: só avisa o cliente.
      const status = error.response?.status;
      if (!status || status >= 500) {
        console.error("Erro ao calcular frete:", status ?? error.message);
      }

      setErro(
        error.response?.data?.mensagem ||
          "Não foi possível calcular o valor da busca e entrega."
      );
    } finally {
      setCalculandoFrete(false);
    }
  }, [
    transporte,
    lojaId,
    coordenadasEntrega?.latitude,
    coordenadasEntrega?.longitude,
    setErro,
  ]);

  useEffect(() => {
    calcularFrete();
  }, [calcularFrete]);

  // ==========================================================
  // PREÇOS
  // ==========================================================

  const precoServico = Number(servico?.preco || 0);

  const total =
    precoServico +
    (transporte === "com" ? Number(frete || 0) : 0);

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

    if (transporte === "com") {
      if (!coordenadasEntrega) {
        alert(
          "Defina sua localização para calcular o valor da busca e entrega."
        );
        return;
      }

      if (calculandoFrete) {
        alert("Aguarde o cálculo da busca e entrega.");
        return;
      }

      if (!freteCalculado) {
        alert("A busca e entrega não está disponível para este endereço.");
        return;
      }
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
              latitude: coordenadasEntrega.latitude,
              longitude: coordenadasEntrega.longitude,
              endereco_busca: usouLocalizacaoAtual ? null : enderecoEmTexto(endereco) || null,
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
    transporte === "com" && (!coordenadasEntrega || calculandoFrete || !freteCalculado);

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
          coordenadasEntrega={coordenadasEntrega}
          usandoLocalizacao={usandoLocalizacao}
          usarLocalizacaoAtual={usarLocalizacaoAtual}
          mensagemLocalizacao={mensagemLocalizacao}
          calculandoFrete={calculandoFrete}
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
          freteCalculado={freteCalculado}
          calculandoFrete={calculandoFrete}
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
