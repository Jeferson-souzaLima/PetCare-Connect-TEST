import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Check, ChevronDown, Clock, Info, MapPin, PawPrint, Store } from "lucide-react";
import { formatarMoeda } from "@/utils/formatadores";
import { aguardandoConclusao, statusAgendamento } from "@/utils/statusAgendamento";
import { getMediaUrl } from "@/services/mediaUrl";
import { imagemPadraoPet } from "@/utils/pets";

const FOCO = "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40";

function Linha({ icone: Icone, children }) {
  return (
    <p className="flex items-start gap-2 text-sm text-pc-texto-suave">
      <Icone size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-pc-verde-700" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </p>
  );
}

/** Foto redonda do pet; sem foto (ou se não carregar), a ilustração de cachorro ou gato. */
function FotoPet({ agendamento }) {
  const [falhou, setFalhou] = useState(false);
  const padrao = imagemPadraoPet(agendamento.pet_especie);
  const src = falhou ? padrao : getMediaUrl(agendamento.pet_imagem, padrao);
  return (
    <img
      src={src}
      alt={agendamento.pet_nome ? `Foto de ${agendamento.pet_nome}` : ""}
      loading="lazy"
      onError={() => setFalhou(true)}
      className="h-[72px] w-[72px] shrink-0 rounded-full bg-pc-verde-100 object-cover sm:h-24 sm:w-24"
    />
  );
}

/** Pet, data e hora numa linha, separados por divisórias. Só o nome do pet encolhe (com reticências). */
function Resumo({ icone: Icone, encolhe = false, children }) {
  return (
    <p className={`flex items-center gap-1.5 px-2 text-sm text-pc-texto first:pl-0 last:pr-0 sm:gap-2 sm:px-4 sm:text-base ${encolhe ? "min-w-0 flex-1" : "shrink-0"}`}>
      <Icone size={20} aria-hidden="true" className="shrink-0 text-pc-verde-700" />
      <span className={encolhe ? "truncate" : ""}>{children}</span>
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
    <article className="rounded-[22px] bg-white p-4 shadow-pc-card sm:p-5">
      <div className="flex items-center gap-3 sm:gap-4">
        <FotoPet agendamento={agendamento} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 text-base font-bold text-pc-texto [overflow-wrap:anywhere] sm:text-lg">{agendamento.servico_nome}</h2>
            <span className={`inline-flex max-w-[8.5rem] shrink-0 items-center gap-1 rounded-2xl px-2.5 py-1 text-center text-xs font-semibold leading-tight sm:max-w-[9.5rem] sm:gap-1.5 sm:px-3 sm:text-sm ${status.classe}`}>
              {status.ok && <Check size={16} strokeWidth={3} aria-hidden="true" className="shrink-0" />}
              {status.rotulo}
            </span>
          </div>
          <p className="mt-1 truncate text-pc-texto-suave">{agendamento.nome_fantasia}</p>
          {novo && <span className="mt-1 inline-block rounded-pc-pill bg-pc-lima/30 px-2 py-0.5 text-[10px] font-bold uppercase text-pc-verde-900">Novo</span>}
        </div>
      </div>

      <div className="mt-4 flex items-center divide-x divide-gray-200 border-t border-gray-100 pt-4">
        <Resumo icone={PawPrint} encolhe>{agendamento.pet_nome}{comBuscaEntrega ? " · busca e entrega" : ""}</Resumo>
        <Resumo icone={CalendarDays}>{inicio.toLocaleDateString("pt-BR")}</Resumo>
        <Resumo icone={Clock}>{inicio.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</Resumo>
      </div>

      {aguardandoConclusao(agendamento) && (
        <p className="mt-4 flex items-start gap-3 rounded-2xl bg-pc-verde-100 px-4 py-3 text-sm text-pc-texto">
          <Info size={22} aria-hidden="true" className="shrink-0 text-pc-verde-700" />
          O horário já passou. A loja ainda vai concluir o atendimento.
        </p>
      )}

      <button
        type="button"
        onClick={() => setAberto((valor) => !valor)}
        aria-expanded={aberto}
        aria-controls={idDetalhes}
        className={`mx-auto mt-3 flex min-h-[44px] items-center gap-1.5 rounded-lg font-semibold text-pc-verde-700 hover:underline ${FOCO}`}
      >
        {aberto ? "Ocultar detalhes" : "Ver detalhes"}
        <ChevronDown size={20} aria-hidden="true" className={`transition-transform ${aberto ? "rotate-180" : ""}`} />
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
