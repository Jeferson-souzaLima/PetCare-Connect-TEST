import { AlertTriangle, CheckCircle2, X, XCircle } from "lucide-react";

/*
 * Peças comuns às ações em lote do catálogo (importar planilha, enviar fotos): a janela,
 * a contagem do que está pronto / com problema / para conferir e a lista de itens.
 */

/** Janela modal com título e botão de fechar (sem aoFechar, enquanto um envio não pode ser interrompido). */
export function JanelaLote({ id, titulo, Icone, aoFechar, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby={id} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-lg">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={id} className="flex items-center gap-2 text-xl font-bold text-green-900">
            <Icone aria-hidden="true" /> {titulo}
          </h2>
          {aoFechar && (
            <button type="button" onClick={aoFechar} aria-label="Fechar" className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100">
              <X size={20} />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

/** Selos com as quantidades (o de problema e o de aviso só aparecem quando há algum). */
export function ContagemConferencia({ prontos, problemas, avisos, rotuloProblemas = "com problema" }) {
  return (
    <p className="flex flex-wrap gap-2 text-sm font-semibold">
      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-green-900">
        <CheckCircle2 size={16} aria-hidden="true" /> {prontos}
      </span>
      {problemas > 0 && (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-red-800">
          <XCircle size={16} aria-hidden="true" /> {problemas} {rotuloProblemas}
        </span>
      )}
      {avisos > 0 && (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-amber-900">
          <AlertTriangle size={16} aria-hidden="true" /> {avisos} para conferir
        </span>
      )}
    </p>
  );
}

/** Lista rolável de itens { titulo, mensagem }. */
export function ListaConferencia({ itens, cor }) {
  return (
    <ul className={`max-h-48 space-y-1.5 overflow-y-auto rounded-xl p-3 text-sm ${cor}`}>
      {itens.map((item, indice) => (
        <li key={`${indice}-${item.titulo}`}>
          <span className="font-semibold">{item.titulo}:</span> {item.mensagem}
        </li>
      ))}
    </ul>
  );
}

/** Título e lista de um grupo (só aparece se tiver itens). */
export function GrupoConferencia({ titulo, itens, cor, corTitulo }) {
  if (!itens.length) return null;
  return (
    <div>
      <h3 className={`mb-1 text-sm font-bold ${corTitulo}`}>{titulo}</h3>
      <ListaConferencia itens={itens} cor={cor} />
    </div>
  );
}
