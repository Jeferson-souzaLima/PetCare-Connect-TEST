import { Link } from "react-router-dom";
import { LogoPetCare } from "@/components/ui/LogoPetCare";
import { EmailSuporteRodape, LINK_RODAPE, LinhaLegalRodape } from "@/components/layout/Footer";
import { INICIO_LOJISTA, ITENS_CONTA, ITENS_PRINCIPAIS } from "./itensMenuLojista";

// Mesmos destinos do menu do lojista, sem os itens "Em breve".
const GRUPOS = [
  { titulo: "Sua loja", links: ITENS_PRINCIPAIS.filter((item) => !item.emBreve) },
  { titulo: "Conta e ajuda", links: ITENS_CONTA },
];

/**
 * Rodapé da área do lojista: no fim do conteúdo, ao lado do menu lateral, no verde do cabeçalho.
 * A barra inferior some ao chegar aqui: a margem negativa devolve o espaço reservado para ela.
 */
export function RodapeLojista() {
  return (
    <footer className="mt-10 overflow-hidden rounded-pc-card bg-pc-verde-900 text-white max-lg:-mb-[6rem]">
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 px-5 py-8 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div className="col-span-2 md:col-span-1">
          <Link
            to={INICIO_LOJISTA}
            aria-label="Painel do lojista"
            className="inline-block rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-lima/60"
          >
            <LogoPetCare alt="" className="h-10" />
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/75">
            Área do Lojista: produtos, serviços, pedidos e agenda da sua loja em um só lugar.
          </p>
        </div>

        <nav aria-label="Rodapé do lojista" className="contents">
          {GRUPOS.map(({ titulo, links }) => (
            <div key={titulo}>
              <h2 className="text-sm font-bold text-white">{titulo}</h2>
              <ul className="mt-3 space-y-2.5">
                {links.map(({ id, rotulo, destino }) => (
                  <li key={id}>
                    <Link to={destino} className={LINK_RODAPE}>
                      {rotulo}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="col-span-2 md:col-span-1">
          <h2 className="text-sm font-bold text-white">Atendimento ao lojista</h2>
          <EmailSuporteRodape className="mt-3" />
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-white/10 px-5 py-4 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <LinhaLegalRodape extras={[{ rotulo: "Ir para o site", destino: "/" }]} />
      </div>
    </footer>
  );
}
