import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ChevronDown, Clock, MapPin, PawPrint, Store } from "lucide-react";
import { formatarMoeda } from "@/utils/formatadores";
import { aguardandoConclusao, statusAgendamento } from "@/utils/statusAgendamento";

const FOCO = "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40";

function Linha({ icone: Icone, children }) {
  return (
    <p className="flex items-start gap-2 text-sm text-pc-texto-suave">
      <Icone size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-pc-verde-700" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </p>
  );
}

/** Cartão de um agendamento do cliente, com detalhes que abrem e fecham e o cancelamento. */
export function CartaoMeuAgendamento({ agendamento, novo, podeCancelar, cancelando, aoCancelar }) {
  const [aberto, setAberto] = useState(false);
  const idDetalhes = useId();
  const status = statusAgendamento(agendamento.status);
  const comBuscaEntrega = Number(agendamento.busca_entrega) === 1;
  const inicio = new Date(agendamento.data_inicio);
  const endereco = [agendamento.loja_endereco, [agendamento.loja_cidade, agendamento.loja_uf].filter(Boolean).join(" - ")]
    .filter(Boolean)
    .join(", ");

  return (
    <article className="rounded-pc-card bg-white p-4 shadow-pc-card sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-pc-texto">{agendamento.servico_nome}</h2>
          <p className="mt-0.5 text-sm text-pc-texto-suave">{agendamento.nome_fantasia}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={`rounded-pc-pill px-2.5 py-1 text-xs font-semibold ${status.classe}`}>{status.rotulo}</span>
          {novo && <span className="rounded-pc-pill bg-pc-lima/30 px-2 py-0.5 text-[10px] font-bold uppercase text-pc-verde-900">Novo</span>}
        </div>
      </div>

      <div className="mt-3 grid gap-1.5 sm:grid-cols-3">
        <Linha icone={PawPrint}>{agendamento.pet_nome}{comBuscaEntrega ? " · busca e entrega" : ""}</Linha>
        <Linha icone={CalendarDays}>{inicio.toLocaleDateString("pt-BR")}</Linha>
        <Linha icone={Clock}>{inicio.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</Linha>
      </div>

      {aguardandoConclusao(agendamento) && (
        <p className="mt-3 rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-800">O horário já passou. A loja ainda vai concluir o atendimento.</p>
      )}

      <button
        type="button"
        onClick={() => setAberto((valor) => !valor)}
        aria-expanded={aberto}
        aria-controls={idDetalhes}
        className={`mt-3 flex min-h-[44px] items-center gap-1 rounded-lg text-sm font-semibold text-pc-verde-700 hover:underline ${FOCO}`}
      >
        {aberto ? "Ocultar detalhes" : "Ver detalhes"}
        <ChevronDown size={16} aria-hidden="true" className={`transition-transform ${aberto ? "rotate-180" : ""}`} />
      </button>

      {aberto && (
        <div id={idDetalhes} className="space-y-1.5 border-t border-gray-100 pt-3">
          <Linha icone={Store}>
            <Link to={`/lojas/${agendamento.loja_id}`} className={`rounded font-semibold text-pc-verde-700 hover:underline ${FOCO}`}>
              {agendamento.nome_fantasia}
            </Link>
          </Linha>
          {endereco && <Linha icone={MapPin}>{endereco}</Linha>}
          <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
            <div>
              <dt className="text-xs text-pc-texto-suave">Duração</dt>
              <dd className="font-semibold text-pc-texto">{agendamento.duracao_min} min</dd>
            </div>
            <div>
              <dt className="text-xs text-pc-texto-suave">Valor do serviço</dt>
              <dd className="font-semibold text-pc-texto">{formatarMoeda(agendamento.preco)}</dd>
            </div>
            {comBuscaEntrega && (
              <>
                <div>
                  <dt className="text-xs text-pc-texto-suave">Busca e entrega</dt>
                  <dd className="font-semibold text-pc-texto">{formatarMoeda(agendamento.valor_busca_entrega)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-pc-texto-suave">Total</dt>
                  <dd className="font-semibold text-pc-texto">
                    {formatarMoeda(Number(agendamento.preco) + Number(agendamento.valor_busca_entrega))}
                  </dd>
                </div>
              </>
            )}
          </dl>
          {agendamento.observacoes && (
            <p className="mt-2 rounded-xl bg-pc-fundo px-3 py-2 text-sm text-pc-texto-suave">
              <span className="font-semibold text-pc-texto">Observações: </span>
              {agendamento.observacoes}
            </p>
          )}
        </div>
      )}

      {podeCancelar && (
        <div className="mt-3 border-t border-gray-100 pt-3">
          <button
            type="button"
            onClick={() => aoCancelar(agendamento)}
            disabled={cancelando}
            className={`min-h-[44px] w-full rounded-pc-pill border border-red-200 px-6 font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60 sm:w-auto ${FOCO}`}
          >
            {cancelando ? "Cancelando..." : "Cancelar agendamento"}
          </button>
          {agendamento.status === "confirmado" && (
            <p className="mt-2 text-xs text-pc-texto-suave">O valor pago é devolvido pelo Mercado Pago.</p>
          )}
        </div>
      )}
    </article>
  );
}
