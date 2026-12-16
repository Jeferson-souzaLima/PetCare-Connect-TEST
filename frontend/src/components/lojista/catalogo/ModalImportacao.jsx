import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, X, XCircle } from "lucide-react";
import { CAMPO_ARQUIVO } from "@/components/lojista/estilosFormulario";
import { baixarModelo, conferirPlanilha, importarPlanilha } from "@/services/importacaoService";

const TEXTOS = {
  produtos: {
    titulo: "Importar produtos por planilha",
    modelo: "Uma aba por categoria, com as colunas da ficha técnica e as instruções de preenchimento.",
    singular: "produto",
    plural: "produtos",
    depois: "Os produtos entram inativos: em Meus Produtos, adicione uma foto em cada um e ative.",
  },
  servicos: {
    titulo: "Importar serviços por planilha",
    modelo: "Uma aba com as colunas do serviço e da ficha técnica, e as instruções de preenchimento.",
    singular: "serviço",
    plural: "serviços",
    depois: "Os serviços entram ativos. A foto é opcional e pode ser adicionada depois.",
  },
};

const ERRO_PADRAO = {
  modelo: "Não foi possível baixar a planilha modelo. Tente de novo.",
  conferir: "Não foi possível conferir a planilha. Tente de novo.",
  importar: "Não foi possível importar a planilha. Tente de novo.",
};

const quantos = (n, { singular, plural }) => `${n} ${n === 1 ? singular : plural}`;
const onde = ({ aba, linha }, tipo) => (tipo === "produtos" ? `${aba} · linha ${linha}` : `Linha ${linha}`);

function ListaDeLinhas({ itens, tipo, cor }) {
  return (
    <ul className={`max-h-48 space-y-1.5 overflow-y-auto rounded-xl p-3 text-sm ${cor}`}>
      {itens.map((item) => (
        <li key={`${item.aba}-${item.linha}-${item.mensagem ?? item.nome}`}>
          <span className="font-semibold">{onde(item, tipo)}:</span> {item.mensagem ?? item.nome}
        </li>
      ))}
    </ul>
  );
}

/** Resultado da conferência: o que está pronto, o que fica de fora e o que vale conferir. */
function Conferencia({ analise, tipo, textos }) {
  const { prontos, problemas, avisos } = analise;
  return (
    <div className="space-y-3">
      <p className="flex flex-wrap gap-2 text-sm font-semibold">
        <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-green-900">
          <CheckCircle2 size={16} aria-hidden="true" /> {quantos(prontos.length, textos)} pronto{prontos.length === 1 ? "" : "s"}
        </span>
        {problemas.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-red-800">
            <XCircle size={16} aria-hidden="true" /> {problemas.length} com problema
          </span>
        )}
        {avisos.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-amber-900">
            <AlertTriangle size={16} aria-hidden="true" /> {avisos.length} para conferir
          </span>
        )}
      </p>

      {problemas.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-bold text-red-800">Ficam de fora (corrija e envie de novo só essas linhas)</h3>
          <ListaDeLinhas itens={problemas} tipo={tipo} cor="bg-red-50 text-red-900" />
        </div>
      )}
      {avisos.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-bold text-amber-900">Entram, mas vale conferir</h3>
          <ListaDeLinhas itens={avisos} tipo={tipo} cor="bg-amber-50 text-amber-900" />
        </div>
      )}
      {prontos.length > 0 && (
        <details className="rounded-xl border border-gray-200 p-3">
          <summary className="cursor-pointer text-sm font-semibold text-green-900">Ver os {quantos(prontos.length, textos)} prontos</summary>
          <div className="mt-2">
            <ListaDeLinhas itens={prontos} tipo={tipo} cor="bg-gray-50 text-gray-800" />
          </div>
        </details>
      )}
    </div>
  );
}

/**
 * Importação por planilha: baixar o modelo, enviar para conferir (nada é gravado) e importar
 * as linhas prontas. O servidor confere o arquivo de novo na importação.
 */
export function ModalImportacao({ tipo, aoFechar, aoImportar }) {
  const textos = TEXTOS[tipo];
  const [arquivo, setArquivo] = useState(null);
  const [analise, setAnalise] = useState(null);
  const [criados, setCriados] = useState(null);
  const [ocupado, setOcupado] = useState(null);
  const [erro, setErro] = useState("");

  const executar = async (acao, trabalho) => {
    setOcupado(acao);
    setErro("");
    try {
      await trabalho();
    } catch (falha) {
      setErro(falha?.response?.data?.mensagem || ERRO_PADRAO[acao]);
    } finally {
      setOcupado(null);
    }
  };

  const conferir = () =>
    executar("conferir", async () => {
      setAnalise(null);
      setAnalise(await conferirPlanilha(tipo, arquivo));
    });

  const importar = () =>
    executar("importar", async () => {
      const resultado = await importarPlanilha(tipo, arquivo);
      setCriados(resultado.criados);
      aoImportar();
    });

  const prontos = analise?.prontos.length ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="titulo-importacao" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-lg">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id="titulo-importacao" className="flex items-center gap-2 text-xl font-bold text-green-900">
            <FileSpreadsheet aria-hidden="true" /> {textos.titulo}
          </h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100">
            <X size={20} />
          </button>
        </div>

        {criados !== null ? (
          <div className="space-y-4" role="status">
            <p className="flex items-center gap-2 rounded-xl bg-green-50 p-4 font-semibold text-green-900">
              <CheckCircle2 aria-hidden="true" /> {quantos(criados, textos)} importado{criados === 1 ? "" : "s"}.
            </p>
            <p className="text-sm text-gray-700">{textos.depois}</p>
            <div className="flex justify-end">
              <button type="button" onClick={aoFechar} className="rounded-xl bg-[#0E5617] px-4 py-2 text-white">
                Concluir
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <section className="space-y-2">
              <h3 className="font-semibold text-gray-800">1. Baixe a planilha modelo</h3>
              <p className="text-sm text-gray-600">{textos.modelo}</p>
              <button
                type="button"
                onClick={() => executar("modelo", () => baixarModelo(tipo))}
                disabled={ocupado !== null}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-[#0E5617] px-4 py-2 font-semibold text-[#0E5617] hover:bg-green-50 disabled:opacity-60"
              >
                <Download size={18} aria-hidden="true" /> {ocupado === "modelo" ? "Baixando..." : "Baixar modelo"}
              </button>
            </section>

            <section className="space-y-2">
              <h3 className="font-semibold text-gray-800">2. Preencha e envie para conferir</h3>
              <p className="text-sm text-gray-600">Nada é salvo nesta etapa: você vê o que está pronto e o que precisa de ajuste.</p>
              <input
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                aria-label="Escolher a planilha preenchida"
                onChange={(e) => {
                  setArquivo(e.target.files?.[0] ?? null);
                  setAnalise(null);
                  setErro("");
                }}
                className={CAMPO_ARQUIVO}
              />
              <button
                type="button"
                onClick={conferir}
                disabled={!arquivo || ocupado !== null}
                className="rounded-xl bg-[#0E5617] px-4 py-2 font-semibold text-white disabled:opacity-60"
              >
                {ocupado === "conferir" ? "Conferindo..." : "Conferir planilha"}
              </button>
            </section>

            {erro && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">
                {erro}
              </p>
            )}

            {analise && (
              <section aria-live="polite" className="space-y-3 border-t border-gray-100 pt-4">
                <h3 className="font-semibold text-gray-800">3. Confira e importe</h3>
                <Conferencia analise={analise} tipo={tipo} textos={textos} />
                {prontos > 0 && <p className="text-sm text-gray-600">{textos.depois}</p>}
                <div className="flex justify-end gap-3">
                  <button type="button" onClick={aoFechar} className="rounded-xl bg-gray-200 px-4 py-2">
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={importar}
                    disabled={prontos === 0 || ocupado !== null}
                    className="rounded-xl bg-[#0E5617] px-4 py-2 font-semibold text-white disabled:opacity-60"
                  >
                    {ocupado === "importar" ? "Importando..." : `Importar ${quantos(prontos, textos)}`}
                  </button>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
