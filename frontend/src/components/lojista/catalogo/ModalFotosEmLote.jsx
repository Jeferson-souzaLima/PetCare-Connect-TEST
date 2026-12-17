import { useMemo, useState } from "react";
import { CheckCircle2, Images } from "lucide-react";
import { CAMPO_ARQUIVO } from "@/components/lojista/estilosFormulario";
import { ContagemConferencia, GrupoConferencia, JanelaLote, ListaConferencia } from "@/components/lojista/catalogo/ConferenciaLote";
import { alterarAtivoProduto, enviarImagensProduto } from "@/services/produtoService";
import { conferirFotos, inativosComFoto, LIMITE_ARQUIVOS, mensagemDoEnvio, processarEmFila } from "@/utils/fotosEmLote";
import { prepararImagens } from "@/utils/prepararImagem";

const BOTAO = "rounded-xl bg-[#0E5617] px-4 py-2 font-semibold text-white disabled:opacity-60";
const BOTAO_SECUNDARIO = "rounded-xl bg-gray-200 px-4 py-2";

const produtosTexto = (n) => `${n} produto${n === 1 ? "" : "s"}`;
const fotosTexto = (n) => `${n} foto${n === 1 ? "" : "s"}`;
const comoFalhas = (falhas, padrao) => falhas.map(({ item, erro }) => ({ titulo: item.nome, mensagem: mensagemDoEnvio(erro, padrao) }));

function Exemplo({ children }) {
  return <code className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-800">{children}</code>;
}

/** Barra de progresso do envio. */
function Progresso({ feitos, total }) {
  return (
    <div className="space-y-2" role="status">
      <p className="text-sm font-semibold text-gray-800">
        Enviando fotos... {feitos} de {produtosTexto(total)}
      </p>
      <progress value={feitos} max={total} className="h-2 w-full accent-[#0E5617]" />
      <p className="text-xs text-gray-600">Não feche esta janela até terminar.</p>
    </div>
  );
}

/** Conferência das fotos escolhidas: nada é enviado até o lojista confirmar. */
function Conferencia({ analise }) {
  const { prontos, problemas, avisos } = analise;
  const totalFotos = prontos.reduce((soma, { arquivos }) => soma + arquivos.length, 0);
  return (
    <div className="space-y-3">
      <ContagemConferencia prontos={`${produtosTexto(prontos.length)} · ${fotosTexto(totalFotos)}`} problemas={problemas.length} avisos={avisos.length} rotuloProblemas="fora do envio" />
      <GrupoConferencia titulo="Ficam de fora" itens={problemas} cor="bg-red-50 text-red-900" corTitulo="text-red-800" />
      <GrupoConferencia titulo="Vale conferir" itens={avisos} cor="bg-amber-50 text-amber-900" corTitulo="text-amber-900" />
      {prontos.length > 0 && (
        <details className="rounded-xl border border-gray-200 p-3">
          <summary className="cursor-pointer text-sm font-semibold text-green-900">Ver as fotos de cada produto</summary>
          <div className="mt-2">
            <ListaConferencia
              itens={prontos.map(({ produto, arquivos }) => ({ titulo: produto.nome, mensagem: arquivos.map((arquivo) => arquivo.name).join(", ") }))}
              cor="bg-gray-50 text-gray-800"
            />
          </div>
        </details>
      )}
    </div>
  );
}

/** Fim do envio: quem recebeu foto, quem falhou (com nova tentativa) e o botão de ativar. */
function Resultado({ resultado, ativacao, ocupado, aoTentarDeNovo, aoAtivar, aoFechar }) {
  const ativaveis = inativosComFoto(resultado.enviados).filter((produto) => !ativacao?.ativados.includes(produto.id));
  return (
    <div className="space-y-4" role="status">
      {resultado.enviados.length > 0 && (
        <p className="flex items-center gap-2 rounded-xl bg-green-50 p-4 font-semibold text-green-900">
          <CheckCircle2 aria-hidden="true" /> {produtosTexto(resultado.enviados.length)} {resultado.enviados.length === 1 ? "recebeu" : "receberam"} foto.
        </p>
      )}
      <GrupoConferencia titulo="Não foram enviadas" itens={comoFalhas(resultado.falhas, "Não foi possível enviar as fotos.")} cor="bg-red-50 text-red-900" corTitulo="text-red-800" />

      {ativacao?.ativados.length > 0 && (
        <p className="rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-900">
          {produtosTexto(ativacao.ativados.length)} ativado{ativacao.ativados.length === 1 ? "" : "s"}: já aparece{ativacao.ativados.length === 1 ? "" : "m"} para os clientes.
        </p>
      )}
      {ativacao && (
        <GrupoConferencia titulo="Não foram ativados (edite o produto para ver o que falta)" itens={comoFalhas(ativacao.falhas, "Não foi possível ativar o produto.")} cor="bg-red-50 text-red-900" corTitulo="text-red-800" />
      )}

      <div className="flex flex-wrap justify-end gap-3">
        {resultado.falhas.length > 0 && (
          <button type="button" onClick={aoTentarDeNovo} disabled={ocupado} className={BOTAO_SECUNDARIO}>
            Tentar de novo ({resultado.falhas.length})
          </button>
        )}
        {ativaveis.length > 0 && (
          <button type="button" onClick={() => aoAtivar(ativaveis)} disabled={ocupado} className={BOTAO}>
            {ocupado ? "Ativando..." : ativaveis.length === 1 ? "Ativar o produto que recebeu foto" : `Ativar os ${produtosTexto(ativaveis.length)} que receberam foto`}
          </button>
        )}
        <button type="button" onClick={aoFechar} disabled={ocupado} className={ativaveis.length ? BOTAO_SECUNDARIO : BOTAO}>
          Concluir
        </button>
      </div>
    </div>
  );
}

/**
 * Envio de fotos em lote: o nome de cada arquivo é o SKU ou o código de barras do produto.
 * A conferência é feita no navegador; o envio usa a rota de fotos de cada produto (o servidor
 * confere se o produto é da loja). Cada foto é reduzida antes de ir.
 */
export function ModalFotosEmLote({ produtos, aoFechar, aoAtualizar }) {
  const [arquivos, setArquivos] = useState([]);
  const [incluirComFoto, setIncluirComFoto] = useState(false);
  const [progresso, setProgresso] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [ativacao, setAtivacao] = useState(null);
  const [ativando, setAtivando] = useState(false);

  const excesso = arquivos.length > LIMITE_ARQUIVOS;
  const analise = useMemo(
    () => (arquivos.length && !excesso ? conferirFotos(arquivos, produtos, { incluirComFoto }) : null),
    [arquivos, excesso, produtos, incluirComFoto],
  );

  const enviar = async (lista) => {
    setProgresso({ feitos: 0, total: lista.length });
    const { feitos, falhas } = await processarEmFila(
      lista,
      async ({ produto, arquivos: fotos }) => enviarImagensProduto(produto.id, await prepararImagens(fotos, { otimizar: true })),
      { aoAvancar: () => setProgresso((atual) => ({ ...atual, feitos: atual.feitos + 1 })) },
    );
    setResultado((anterior) => ({
      enviados: [...(anterior?.enviados ?? []), ...feitos.map((item) => item.produto)],
      falhas: falhas.map(({ item, erro }) => ({ item: { ...item, nome: item.produto.nome }, erro })),
    }));
    setProgresso(null);
    if (feitos.length) aoAtualizar();
  };

  const ativar = async (lista) => {
    setAtivando(true);
    const { feitos, falhas } = await processarEmFila(lista, (produto) => alterarAtivoProduto(produto, true));
    setAtivacao((anterior) => ({ ativados: [...(anterior?.ativados ?? []), ...feitos.map((produto) => produto.id)], falhas }));
    setAtivando(false);
    if (feitos.length) aoAtualizar();
  };

  const conteudo = () => {
    if (progresso) return <Progresso {...progresso} />;
    if (resultado) {
      return (
        <Resultado
          resultado={resultado}
          ativacao={ativacao}
          ocupado={ativando}
          aoTentarDeNovo={() => enviar(resultado.falhas.map(({ item }) => item))}
          aoAtivar={ativar}
          aoFechar={aoFechar}
        />
      );
    }
    return (
      <div className="space-y-5">
        <section className="space-y-2">
          <h3 className="font-semibold text-gray-800">1. Dê nome às fotos</h3>
          <p className="text-sm text-gray-600">
            O nome de cada foto é o SKU ou o código de barras do produto, como <Exemplo>RAC-001.jpg</Exemplo> ou <Exemplo>7891000100103.jpg</Exemplo>.
          </p>
          <p className="text-sm text-gray-600">
            Mais fotos do mesmo produto: <Exemplo>RAC-001 (2).jpg</Exemplo>, <Exemplo>RAC-001 (3).jpg</Exemplo>. A foto sem número vira a principal.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="font-semibold text-gray-800">2. Escolha as fotos e confira</h3>
          <p className="text-sm text-gray-600">Nada é enviado nesta etapa. Até {LIMITE_ARQUIVOS} fotos por vez.</p>
          <input
            type="file"
            multiple
            accept="image/*"
            aria-label="Escolher as fotos dos produtos"
            onChange={(e) => setArquivos(Array.from(e.target.files ?? []))}
            className={CAMPO_ARQUIVO}
          />
          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={incluirComFoto} onChange={(e) => setIncluirComFoto(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0E5617]" />
            Adicionar também aos produtos que já têm foto
          </label>
        </section>

        {produtos.length === 0 && (
          <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
            Sua loja ainda não tem produtos. Cadastre ou importe os produtos antes de enviar as fotos.
          </p>
        )}
        {excesso && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">
            Você escolheu {arquivos.length} fotos. Envie no máximo {LIMITE_ARQUIVOS} por vez.
          </p>
        )}

        {analise && (
          <section aria-live="polite" className="space-y-3 border-t border-gray-100 pt-4">
            <h3 className="font-semibold text-gray-800">3. Envie</h3>
            <Conferencia analise={analise} />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={aoFechar} className={BOTAO_SECUNDARIO}>
                Cancelar
              </button>
              <button type="button" onClick={() => enviar(analise.prontos)} disabled={analise.prontos.length === 0} className={BOTAO}>
                Enviar fotos de {produtosTexto(analise.prontos.length)}
              </button>
            </div>
          </section>
        )}
      </div>
    );
  };

  return (
    <JanelaLote id="titulo-fotos-lote" titulo="Enviar fotos em lote" Icone={Images} aoFechar={progresso || ativando ? undefined : aoFechar}>
      {conteudo()}
    </JanelaLote>
  );
}
