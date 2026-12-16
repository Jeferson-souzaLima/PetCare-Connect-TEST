import { ChevronDown, Clock3, MapPin, Store } from "lucide-react";

import { FotoServico } from "../servicos/FotoServico";
import { FichaTecnica } from "../ui/FichaTecnica";
import { useFichaTecnicaServico } from "@/hooks/useFichaTecnica";
import { formatarMoeda, textoSemMarkdown } from "../../utils/formatadores";
import { linhasDaFicha } from "../../utils/fichaTecnica";

/**
 * Cabeçalho compacto do agendamento: foto do serviço (ou logo da loja), nome, loja, duração e valor.
 * Endereço da loja, descrição e ficha técnica ficam em "Endereço e detalhes", para as etapas aparecerem logo.
 */
export default function AgendamentoCabecalho({ loja, servico }) {
  const { config: fichaConfig } = useFichaTecnicaServico();
  const linhasFicha = linhasDaFicha(fichaConfig?.campos ?? [], servico?.ficha);
  const temEndereco = Boolean(loja?.endereco || loja?.cidade || loja?.cep);
  const temDetalhes = temEndereco || Boolean(servico?.descricao) || linhasFicha.length > 0;

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center gap-4">
        <FotoServico
          servico={{ imagem: servico?.imagem, loja_imagem: loja?.imagem }}
          className="h-20 w-20 shrink-0 rounded-2xl border border-gray-100 sm:h-24 sm:w-24"
        />

        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold leading-tight text-gray-900 sm:text-2xl">{servico?.nome}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-600">
            <Store className="h-4 w-4 shrink-0 text-[#0E5617]" aria-hidden="true" />
            <span className="truncate">{loja?.nome_fantasia || "Loja"}</span>
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {servico?.duracao_min > 0 && (
              <span className="inline-flex items-center gap-1 text-gray-600">
                <Clock3 className="h-4 w-4" aria-hidden="true" /> {servico.duracao_min} min
              </span>
            )}
            <span className="text-lg font-bold text-[#0E5617]">{formatarMoeda(servico?.preco)}</span>
          </p>
        </div>
      </div>

      {temDetalhes && (
        <details className="group mt-3 border-t border-gray-100 pt-2">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-[#0E5617] [&::-webkit-details-marker]:hidden">
            Endereço e detalhes
            <ChevronDown className="h-4 w-4 transition group-open:rotate-180" aria-hidden="true" />
          </summary>

          {temEndereco && (
            <p className="mt-1 flex items-start gap-2 text-sm text-gray-700">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0E5617]" aria-hidden="true" />
              <span>
                {[loja?.endereco, [loja?.cidade, loja?.uf].filter(Boolean).join(" - "), loja?.cep && `CEP ${loja.cep}`].filter(Boolean).join(" · ")}
              </span>
            </p>
          )}

          {servico?.descricao && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-700">{textoSemMarkdown(servico.descricao)}</p>}

          {linhasFicha.length > 0 && (
            <div className="mt-3">
              <FichaTecnica linhas={linhasFicha} />
            </div>
          )}
        </details>
      )}
    </section>
  );
}
