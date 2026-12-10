import { useState } from "react";
import { CalendarDays, Check, Clock3 } from "lucide-react";

import CabecalhoSecao from "../ui/CabecalhoSecao";
import { FaixaRolavel } from "../ui/FaixaRolavel";
import { formatarDataISO } from "../../utils/formatadores";
import { agruparPorPeriodo, diasParaEscolher, periodoAberto } from "../../utils/agendaHorarios";

const OPCAO = "shrink-0 snap-start rounded-2xl border font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5617] focus-visible:ring-offset-1";
const MARCADA = "border-[#0E5617] bg-[#0E5617] text-white shadow-sm";
const LIVRE = "border-gray-200 bg-white text-gray-700 hover:border-green-500 hover:bg-green-50";

function Aviso({ carregando, children }) {
  return (
    <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-5 text-center text-sm text-gray-500">
      {carregando ? (
        <div className="mx-auto h-7 w-7 animate-spin rounded-full border-4 border-green-100 border-t-[#0E5617] motion-reduce:animate-none" />
      ) : (
        <Clock3 className="mx-auto h-6 w-6 text-gray-400" aria-hidden="true" />
      )}
      <p className="mt-2">{children}</p>
    </div>
  );
}

/**
 * Escolha do dia (faixa com os próximos dias) e do horário: os horários do dia ficam separados por
 * período (madrugada, manhã, tarde, noite), e os do período aberto, em uma faixa lateral. Assim a
 * tela tem o mesmo tamanho com 4 ou 288 horários.
 */
export default function SeletorDataHorario({ data, hora, setHora, dataMinima, horariosDisponiveis, carregandoHorarios, onAlterarData }) {
  const [periodoEscolhido, setPeriodoEscolhido] = useState(null);
  const dias = diasParaEscolher(dataMinima);
  const grupos = agruparPorPeriodo(horariosDisponiveis);
  const aberto = periodoAberto(grupos, periodoEscolhido, hora);
  const horariosDoPeriodo = grupos.find((grupo) => grupo.id === aberto)?.horarios ?? [];

  return (
    <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <CabecalhoSecao icon={CalendarDays} titulo="Quando?" descricao="Escolha o dia e depois um horário livre." className="mb-4" />

      <FaixaRolavel rotulo="Dia do atendimento" marcado={data}>
        {dias.map((dia) => {
          const marcado = dia.iso === data;
          return (
            <button
              key={dia.iso}
              type="button"
              aria-pressed={marcado}
              onClick={() => onAlterarData(dia.iso)}
              className={`${OPCAO} flex w-16 flex-col items-center py-2 ${marcado ? MARCADA : LIVRE}`}
            >
              <span className={`text-xs ${marcado ? "text-green-100" : "text-gray-500"}`}>{dia.semana}</span>
              <span className="text-xl leading-tight">{dia.dia}</span>
              <span className={`text-xs font-normal ${marcado ? "text-green-100" : "text-gray-500"}`}>{dia.mes}</span>
            </button>
          );
        })}
      </FaixaRolavel>

      <div className="mt-4">
        {!data ? (
          <Aviso>Escolha um dia para ver os horários livres.</Aviso>
        ) : carregandoHorarios ? (
          <Aviso carregando>Buscando horários livres...</Aviso>
        ) : grupos.length === 0 ? (
          <Aviso>Nenhum horário livre neste dia. Escolha outro dia.</Aviso>
        ) : (
          <>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Período do dia">
              {grupos.map((grupo) => {
                const marcado = grupo.id === aberto;
                return (
                  <button
                    key={grupo.id}
                    type="button"
                    aria-pressed={marcado}
                    onClick={() => setPeriodoEscolhido(grupo.id)}
                    className={`min-h-[40px] rounded-full border px-3.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5617] ${
                      marcado ? "border-[#0E5617] bg-green-50 text-[#0E5617]" : "border-gray-200 bg-white text-gray-600 hover:border-green-500"
                    }`}
                  >
                    {grupo.nome} <span className="font-normal text-gray-500">({grupo.horarios.length})</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3">
              <FaixaRolavel rotulo="Horário" marcado={`${aberto}-${hora}`}>
                {horariosDoPeriodo.map((horario) => {
                  const marcado = horario === hora;
                  return (
                    <button
                      key={horario}
                      type="button"
                      aria-pressed={marcado}
                      onClick={() => setHora(horario)}
                      className={`${OPCAO} min-h-[44px] min-w-[76px] px-3 ${marcado ? MARCADA : LIVRE}`}
                    >
                      {horario}
                    </button>
                  );
                })}
              </FaixaRolavel>
            </div>
          </>
        )}
      </div>

      {data && hora && (
        <p className="mt-3 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Atendimento em <strong>{formatarDataISO(data)}</strong> às <strong>{hora}</strong>.
          </span>
        </p>
      )}
    </section>
  );
}
