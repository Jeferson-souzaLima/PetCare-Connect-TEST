import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, CalendarDays } from "lucide-react";
import { cancelarMeuAgendamento } from "@/services/agendaService";
import { listarMeusAgendamentos } from "@/services/homeService";
import MensagemStatus from "@/components/ui/MensagemStatus";
import { CartaoMeuAgendamento } from "@/components/agendamento/CartaoMeuAgendamento";
import { Footer } from "@/components/layout/Footer";

// O cliente cancela antes do horário começar (regra validada no backend).
const podeCancelar = (agendamento) =>
  ["aguardando_pagamento", "confirmado"].includes(agendamento.status) &&
  new Date(agendamento.data_inicio) > new Date();

const FOCO = "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40";

export default function MeusAgendamentosPage() {
  const [agendamentos, setAgendamentos] = useState([]);
  const [estado, setEstado] = useState("carregando");
  const [cancelando, setCancelando] = useState(null);
  const [aviso, setAviso] = useState(null);
  const novoAgendamento = useLocation().state?.novoAgendamento;

  useEffect(() => {
    let ativo = true;
    listarMeusAgendamentos()
      .then((lista) => {
        if (!ativo) return;
        setAgendamentos(Array.isArray(lista) ? lista : []);
        setEstado("pronto");
      })
      .catch((erro) => {
        console.error("Erro ao carregar agendamentos:", erro?.response?.status ?? erro?.message);
        if (ativo) setEstado("erro");
      });
    return () => { ativo = false; };
  }, []);

  const cancelar = async (agendamento) => {
    const confirmacao = agendamento.status === "confirmado"
      ? "Cancelar este agendamento? O valor pago será devolvido pelo Mercado Pago na mesma forma de pagamento."
      : "Cancelar este agendamento?";
    if (!window.confirm(confirmacao)) return;

    setCancelando(agendamento.id);
    setAviso(null);
    try {
      const resposta = await cancelarMeuAgendamento(agendamento.id);
      setAgendamentos((atuais) => atuais.map((a) => (a.id === agendamento.id ? { ...a, status: "cancelado_cliente" } : a)));
      setAviso({ tipo: "sucesso", texto: resposta.mensagem || resposta.message || "Agendamento cancelado." });
    } catch (error) {
      setAviso({
        tipo: "erro",
        texto: error.response?.data?.mensagem || error.response?.data?.message || "Não foi possível cancelar o agendamento.",
      });
    } finally {
      setCancelando(null);
    }
  };

  return (
    <div className="min-h-screen bg-pc-fundo">
      <div className="mx-auto max-w-3xl px-4 py-5 md:py-8">
        <Link to="/perfil" className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg text-sm font-semibold text-pc-verde-700 hover:underline ${FOCO}`}>
          <ArrowLeft size={18} aria-hidden="true" />
          Voltar ao perfil
        </Link>
        <div className="mt-3 flex items-center gap-4">
          <img src="/midia/site/agendamentos/calendario.webp" alt="" className="h-24 w-24 shrink-0 object-contain sm:h-28 sm:w-28" />
          <div className="min-w-0">
            <h1 className="text-3xl font-bold leading-tight text-pc-verde-700">Meus agendamentos</h1>
            <p className="mt-1 text-sm text-pc-texto-suave">Acompanhe os serviços agendados para os seus pets.</p>
          </div>
        </div>

        <div className="mt-6 space-y-4">
          <MensagemStatus mensagem={aviso} />

          {estado === "carregando" && <p className="py-10 text-center text-pc-texto-suave">Carregando agendamentos...</p>}

          {estado === "erro" && (
            <MensagemStatus mensagem={{ tipo: "erro", texto: "Não foi possível carregar seus agendamentos. Tente novamente em instantes." }} />
          )}

          {estado === "pronto" && agendamentos.length === 0 && (
            <div className="rounded-pc-card bg-white p-8 text-center shadow-pc-card">
              <CalendarDays size={40} aria-hidden="true" className="mx-auto text-pc-verde-700" />
              <h2 className="mt-3 text-lg font-bold text-pc-texto">Nenhum agendamento ainda</h2>
              <p className="mt-1 text-sm text-pc-texto-suave">Quando você agendar um serviço, ele aparece aqui.</p>
              <Link
                to="/servicos"
                className={`mt-5 inline-flex min-h-[48px] items-center justify-center rounded-pc-pill bg-pc-verde-900 px-6 font-semibold text-white hover:bg-pc-verde-700 ${FOCO}`}
              >
                Ver serviços
              </Link>
            </div>
          )}

          {agendamentos.map((agendamento) => (
            <CartaoMeuAgendamento
              key={agendamento.id}
              agendamento={agendamento}
              novo={agendamento.id === novoAgendamento}
              podeCancelar={podeCancelar(agendamento)}
              cancelando={cancelando === agendamento.id}
              aoCancelar={cancelar}
            />
          ))}
        </div>
      </div>
      <Footer />
    </div>
  );
}
