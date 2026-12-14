import { CalendarDays, Package } from "lucide-react";

const ABAS = [
  { id: "produtos", rotulo: "Produtos", icone: Package },
  { id: "servicos", rotulo: "Serviços", icone: CalendarDays },
];

/** Produtos | Serviços da loja, em pílula: a aba aberta fica verde. */
export function AbasLoja({ aba, aoTrocar }) {
  return (
    <div role="tablist" aria-label="Catálogo da loja" className="grid grid-cols-2 gap-1 rounded-pc-pill bg-white p-1 shadow-pc-card">
      {ABAS.map(({ id, rotulo, icone: Icone }) => {
        const aberta = aba === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={aberta}
            onClick={() => aoTrocar(id)}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-pc-pill text-base font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40 ${
              aberta ? "bg-pc-verde-700 text-white shadow-sm" : "text-pc-texto-suave hover:text-pc-texto"
            }`}
          >
            <Icone className="h-5 w-5" aria-hidden="true" />
            {rotulo}
          </button>
        );
      })}
    </div>
  );
}
