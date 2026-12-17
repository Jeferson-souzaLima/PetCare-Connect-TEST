import { getMediaUrl, IMAGEM_PADRAO_PRODUTO } from "@/services/mediaUrl";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "@/services/api";
import { contarPorSelo, dadosDaEdicao, FILTROS_PRODUTO, filtrarPorNome, filtrarPorSelo, seloDoItem } from "@/utils/catalogoLojista";
import { CAMPO, CAMPO_ARQUIVO, ROTULO } from "@/components/lojista/estilosFormulario";
import { CartaoItemCatalogo } from "@/components/lojista/catalogo/CartaoItemCatalogo";
import { RetornoImpulsionamento, SeloImpulsionado } from "@/components/lojista/catalogo/Impulsionamento";
import { ModalImpulsionar } from "@/components/lojista/catalogo/ModalImpulsionar";
import { CamposPromocao } from "@/components/lojista/catalogo/CamposPromocao";
import { CamposFichaTecnica } from "@/components/lojista/catalogo/CamposFichaTecnica";
import { ModalImportacao } from "@/components/lojista/catalogo/ModalImportacao";
import { ModalFotosEmLote } from "@/components/lojista/catalogo/ModalFotosEmLote";
import { alterarAtivoProduto, enviarImagensProduto } from "@/services/produtoService";
import { CamposEmbalagem, CamposMarcaConteudo } from "@/components/lojista/catalogo/CamposComunsProduto";
import { PrecoCatalogo } from "@/components/lojista/catalogo/PrecoCatalogo";
import { BarraCatalogo, CabecalhoCatalogo, DicaCatalogo, FiltrosCatalogo, ListaCatalogo } from "@/components/lojista/catalogo/ElementosCatalogo";
import { useAuth } from "../../hooks/useAuth";
import { useMeusImpulsionamentos } from "@/hooks/useMeusImpulsionamentos";
import { useCategoriasProduto } from "@/hooks/useCategoriasProduto";
import { useFichaTecnicaProduto } from "@/hooks/useFichaTecnica";
import { camposDoProduto, FICHA_VAZIA_PRODUTO, fichaDoProdutoNoForm, temEspecies } from "@/utils/fichaTecnica";
import { formatarData } from "@/utils/formatadores";
import { FaTrash, FaImage } from "react-icons/fa";
import { prepararImagens } from "@/utils/prepararImagem";

/** Mensagem da API ("mensagem" ou "message") ou do preparo da imagem. */
function mensagemDoErro(erro) {
  return erro?.response?.data?.mensagem || erro?.response?.data?.message || erro?.message || "Erro ao salvar produto.";
}

// Produto controla estoque: zerado ganha o selo "Sem estoque" (e sai da vitrine).
const ESTOQUE = { controlaEstoque: true };

const FORM_VAZIO = {
  nome: "",
  descricao: "",
  preco: "",
  preco_promocional: "",
  promocao_ate: "",
  estoque: "",
  ativo: 1,
  categoria_id: "",
  ...FICHA_VAZIA_PRODUTO,
};

export default function ProdutosLojistaPage() {
  const { usuario, token } = useAuth();
  const [produtos, setProdutos] = useState([]);
  const [busca, setBusca] = useState("");
  // O filtro fica na URL (?filtro=sem_estoque) para o painel e o menu abrirem a lista já filtrada.
  const [parametros, setParametros] = useSearchParams();
  const filtro = parametros.get("filtro") || "todos";
  const filtrar = (id) => setParametros(id === "todos" ? {} : { filtro: id }, { replace: true });
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState(null);
  const [importando, setImportando] = useState(false);
  const [enviandoFotos, setEnviandoFotos] = useState(false);
  // Impulsionamento: { [produto_id]: data de fim } e o produto com a compra aberta.
  const { impulsionados, aVenda } = useMeusImpulsionamentos("produto");
  const [produtoImpulsionando, setProdutoImpulsionando] = useState(null);
  const { categorias, erro: erroCategorias } = useCategoriasProduto();
  const categoriaPorId = (id) => categorias?.find((categoria) => categoria.id === Number(id));
  const nomeDaCategoria = (id) => categoriaPorId(id)?.nome;
  const { config: fichaConfig, erro: erroFicha } = useFichaTecnicaProduto();

  const [form, setForm] = useState(FORM_VAZIO);
  const mudarForm = (campos) => setForm((atual) => ({ ...atual, ...campos }));

  const [imagensFiles, setImagensFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [imagensExistentes, setImagensExistentes] = useState([]);

  // ===============================
  // Carregar produtos
  // ===============================
  const carregarProdutos = async () => {

    try {
      const res = await api.get("/produtos/meus");

      setProdutos(res.data);
    } catch (err) {
      console.error("Erro ao carregar produtos", err?.response?.status ?? err?.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      carregarProdutos();
    }
  }, [token]);

  // ===============================
  // Abrir modal novo/editar
  // ===============================
  const abrirNovo = () => {
    setProdutoEditando(null);
    setForm(FORM_VAZIO);
    setImagensFiles([]);
    setPreviews([]);
    setImagensExistentes([]);
    setShowModal(true);
  };

  const editarProduto = (produto) => {
    setProdutoEditando(produto);
    setForm({ ...produto, categoria_id: produto.categoria_id ?? "", ...fichaDoProdutoNoForm(produto) });

    setImagensFiles([]);
    setPreviews([]);

    setImagensExistentes(
      Array.isArray(produto.imagens)
        ? produto.imagens
        : []
    );

    setShowModal(true);
  };

  // ===============================
  // Salvar Produto
  // ===============================
  const salvarProduto = async (e) => {
    e.preventDefault();

    if (salvando) return;

    if (!produtoEditando && imagensFiles.length === 0) {
      alert("Adicione pelo menos uma imagem.");
      return;
    }

    if (!temEspecies(form.ficha)) {
      alert("Na ficha técnica, escolha para quais animais o produto é indicado.");
      return;
    }

    setSalvando(true);
    try {
      // Prepara as imagens antes de criar o produto: se uma não puder ser usada, nada é criado.
      const imagensProntas = await prepararImagens(imagensFiles, { otimizar: true });

      let produtoId = produtoEditando?.id;
      if (produtoEditando) {
        await api.put(`/produtos/${produtoId}`, dadosDaEdicao(form, produtoEditando));
      } else {
        const res = await api.post("/produtos", form);
        produtoId = res.data.id;
      }

      if (imagensProntas.length > 0) {
        try {
          await enviarImagensProduto(produtoId, imagensProntas);
        } catch (erroImagem) {
          // O produto já foi salvo: a tela passa a editá-lo, para tentar só a imagem de novo sem duplicar.
          if (!produtoEditando) setProdutoEditando({ ...form, id: produtoId, imagens: [] });
          carregarProdutos();
          alert(`Produto salvo, mas as imagens não foram enviadas: ${mensagemDoErro(erroImagem)} Escolha as imagens e salve de novo.`);
          return;
        }
      }

      setShowModal(false);
      carregarProdutos();
    } catch (erro) {
      alert(mensagemDoErro(erro));
    } finally {
      setSalvando(false);
    }
  };

  // ===============================
  // Deletar Produto
  // ===============================
  const deletarProduto = async (produto) => {
    if (!window.confirm(`Deseja excluir "${produto.nome}"?`)) return;
    try {
      await api.delete(`/produtos/${produto.id}`);
      carregarProdutos();
    } catch (erro) {
      alert(erro?.response?.data?.mensagem || erro?.response?.data?.message || "Erro ao excluir produto.");
    }
  };

  // ===============================
  // Deletar Imagem
  // ===============================
  const deletarImagem = async (imagemId) => {
    if (!produtoEditando) return;

    if (!window.confirm("Deseja excluir esta imagem?")) return;

    try {
      await api.delete(
        `/produtos/${produtoEditando.id}/imagens/${imagemId}`
      );

      setImagensExistentes((prev) =>
        prev.filter((imagem) => imagem.id !== imagemId)
      );

      carregarProdutos();
    } catch (err) {
      alert(
        err.response?.data?.mensagem ||
        "Erro ao excluir imagem."
      );
    }
  };

  // ===============================
  // Definir Imagem como Principal
  // ===============================
  const definirComoPrincipal = async (imagemId) => {
    if (!produtoEditando) return;

    try {
      await api.patch(
        `/produtos/${produtoEditando.id}/imagens/${imagemId}/principal`
      );

      setImagensExistentes((prev) =>
        prev.map((imagem) => ({
          ...imagem,
          principal: imagem.id === imagemId ? 1 : 0,
        }))
      );

      carregarProdutos();
    } catch (err) {
      alert(
        err.response?.data?.mensagem ||
        "Erro ao definir imagem principal."
      );
    }
  };

  // ===============================
  // Toggle Ativo/Inativo
  // ===============================
  const toggleAtivo = async (produto) => {
    try {
      await alterarAtivoProduto(produto, !produto.ativo);

      carregarProdutos();
    } catch (erro) {
      alert(mensagemDoErro(erro));
    }
  };

  if (!usuario) {
    return <p className="text-center mt-10">Usuário não logado.</p>;
  }

  const produtosVisiveis = filtrarPorSelo(filtrarPorNome(produtos, busca), filtro, ESTOQUE);
  const filtrandoSemEstoque = filtro === "sem_estoque";
  const produtosSemCategoria = produtos.filter((produto) => !produto.categoria_id).length;
  const produtosSemFoto = produtos.filter((produto) => !produto.imagens?.length).length;

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 pb-12 pt-4 sm:pt-6">

      <CabecalhoCatalogo titulo="Meus Produtos" subtitulo="Gerencie os produtos da sua loja." imagem="/midia/site/lojista/produtos.webp" />
      <RetornoImpulsionamento />
      <BarraCatalogo rotuloNovo="Novo Produto" aoNovo={abrirNovo} busca={busca} aoBuscar={setBusca} placeholder="Buscar produto..." aoImportar={() => setImportando(true)} aoEnviarFotos={() => setEnviandoFotos(true)} />

      {produtos.length > 0 && (
        <FiltrosCatalogo filtros={FILTROS_PRODUTO} contagem={contarPorSelo(produtos, ESTOQUE)} ativo={filtro} aoFiltrar={filtrar} />
      )}
      {filtrandoSemEstoque && produtosVisiveis.length > 0 && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Produtos sem estoque não aparecem para os clientes. Edite o produto e informe a nova quantidade para voltar à vitrine.
        </p>
      )}

      {produtosSemFoto > 0 && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {produtosSemFoto === 1 ? "1 produto está" : `${produtosSemFoto} produtos estão`} sem foto e não pode{produtosSemFoto === 1 ? "" : "m"} ser ativado{produtosSemFoto === 1 ? "" : "s"}. Edite e adicione uma foto, ou use “Enviar fotos em lote”.
        </p>
      )}

      {produtosSemCategoria > 0 && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {produtosSemCategoria === 1 ? "1 produto está" : `${produtosSemCategoria} produtos estão`} sem categoria. Edite e escolha a categoria: sem ela, o produto não aparece quando o cliente filtra por categoria.
        </p>
      )}

      <ListaCatalogo
        rotulo="Produtos"
        carregando={loading}
        total={produtos.length}
        itens={produtosVisiveis}
        busca={busca}
        vazio="Nenhum produto cadastrado."
        semResultado={filtrandoSemEstoque ? "Tudo certo: nenhum produto ativo sem estoque." : "Nenhum produto neste filtro."}
      >
        {produtosVisiveis.map((produto) => (
          <CartaoItemCatalogo
            key={produto.id}
            item={produto}
            imagem={
              <img
                src={getMediaUrl(produto.imagens?.[0]?.caminho, IMAGEM_PADRAO_PRODUTO)}
                alt=""
                loading="lazy"
                className="h-24 w-24 shrink-0 rounded-xl object-contain"
              />
            }
            preco={<PrecoCatalogo item={produto} />}
            detalhe={[
              `${Number(produto.estoque) || 0} em estoque`,
              categorias && (nomeDaCategoria(produto.categoria_id) ?? "Sem categoria"),
              produto.sku && `SKU ${produto.sku}`,
              !produto.imagens?.length && "Sem foto",
            ].filter(Boolean).join(" · ")}
            selo={seloDoItem(produto, ESTOQUE)}
            destaque={<SeloImpulsionado ate={impulsionados[produto.id]} />}
            aoEditar={editarProduto}
            aoImpulsionar={seloDoItem(produto, ESTOQUE) === "ativo" ? setProdutoImpulsionando : undefined}
            impulsionarEmBreve={!aVenda}
            aoAlternarAtivo={toggleAtivo}
            aoExcluir={deletarProduto}
          />
        ))}
      </ListaCatalogo>

      <DicaCatalogo texto="Mantenha seus produtos sempre atualizados para oferecer a melhor experiência aos clientes." />

      {importando && <ModalImportacao tipo="produtos" aoFechar={() => setImportando(false)} aoImportar={carregarProdutos} />}
      {enviandoFotos && <ModalFotosEmLote produtos={produtos} aoFechar={() => setEnviandoFotos(false)} aoAtualizar={carregarProdutos} />}

      {produtoImpulsionando && (
        <ModalImpulsionar
          tipo="produto"
          item={produtoImpulsionando}
          impulsionadoAte={impulsionados[produtoImpulsionando.id] && formatarData(impulsionados[produtoImpulsionando.id])}
          aoFechar={() => setProdutoImpulsionando(null)}
        />
      )}

      {/* MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-center items-center p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-lg">
            <h2 className="text-xl font-bold mb-4 text-green-900">
              {produtoEditando ? "Editar Produto" : "Novo Produto"}
            </h2>

            <form onSubmit={salvarProduto} className="space-y-4">
              <label className={ROTULO}>
                Nome do produto
                <input
                  type="text"
                  placeholder="Ex.: Ração Premium 15 kg"
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                  className={CAMPO}
                  required
                />
              </label>

              <label className={ROTULO}>
                Categoria
                <select
                  value={form.categoria_id ?? ""}
                  onChange={(e) => setForm({ ...form, categoria_id: e.target.value })}
                  className={CAMPO}
                  required
                  disabled={!categorias}
                >
                  <option value="">{categorias ? "Escolha a categoria" : erroCategorias ? "Não foi possível carregar as categorias" : "Carregando..."}</option>
                  {categorias?.map((categoria) => (
                    <option key={categoria.id} value={categoria.id}>
                      {categoria.nome}
                    </option>
                  ))}
                </select>
              </label>

              <CamposMarcaConteudo form={form} unidades={fichaConfig?.unidades} aoMudar={mudarForm} />

              <div className="grid grid-cols-2 gap-3">
                <label className={ROTULO}>
                  Preço (R$)
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    inputMode="decimal"
                    placeholder="12,90"
                    value={form.preco}
                    onChange={(e) => setForm({ ...form, preco: e.target.value })}
                    className={CAMPO}
                    required
                  />
                </label>

                <label className={ROTULO}>
                  Estoque
                  <input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="0"
                    value={form.estoque ?? ""}
                    onChange={(e) => setForm({ ...form, estoque: e.target.value })}
                    className={CAMPO}
                    required
                  />
                </label>
              </div>

              <CamposPromocao form={form} aoMudar={(campos) => setForm({ ...form, ...campos })} />

              <label className={ROTULO}>
                Descrição
                <textarea
                  placeholder="Conte o que o cliente precisa saber sobre o produto."
                  value={form.descricao}
                  onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                  className={CAMPO}
                  rows={3}
                />
              </label>

              <section aria-labelledby="titulo-ficha-produto" className="space-y-4 rounded-xl bg-gray-50 p-3">
                <div>
                  <h3 id="titulo-ficha-produto" className="font-semibold text-green-900">Ficha técnica</h3>
                  <p className="text-xs text-gray-500">
                    {form.categoria_id ? "Ajuda o cliente a escolher. Só os campos preenchidos aparecem na loja." : "Escolha a categoria para ver os campos dela."}
                  </p>
                </div>
                {fichaConfig ? (
                  <CamposFichaTecnica
                    campos={camposDoProduto(fichaConfig, categoriaPorId(form.categoria_id)?.slug)}
                    ficha={form.ficha}
                    aoMudar={(ficha) => mudarForm({ ficha })}
                  />
                ) : (
                  <p className="text-sm text-gray-500">{erroFicha ? "Não foi possível carregar a ficha técnica. Recarregue a página." : "Carregando..."}</p>
                )}
                <CamposEmbalagem form={form} aoMudar={mudarForm} />
              </section>

              {/* IMAGEM */}
              <div>
                <label className="flex items-center gap-2 text-sm font-semibold text-green-900 mb-2">
                  <FaImage /> Imagem do Produto
                </label>

                <input
                  type="file"
                  accept="image/*"
                  multiple
                  aria-label="Escolher imagens do produto"
                  onChange={(e) => {
                    const files = Array.from(e.target.files);

                    setImagensFiles(files);

                    const novasPreviews = files.map((file) =>
                      URL.createObjectURL(file)
                    );

                    setPreviews(novasPreviews);
                  }}
                  className={CAMPO_ARQUIVO}
                />

                {produtoEditando && imagensExistentes.length > 0 && (
                  <div>
                    <p className="text-sm font-semibold text-green-900 mt-3 mb-2">
                      Imagens atuais
                    </p>

                    <div className="grid grid-cols-3 gap-2">
                      {imagensExistentes.map((imagem) => (
                        <div
                          key={imagem.id}
                          className="relative"
                        >
                          <img
                            src={getMediaUrl(imagem.caminho, IMAGEM_PADRAO_PRODUTO)}
                            alt="Imagem do produto"
                            className="w-full h-24 rounded-xl object-cover"
                          />

                          <button
                            type="button"
                            onClick={() => deletarImagem(imagem.id)}
                            className="absolute top-1 right-1 p-2 bg-white text-red-600 rounded-full shadow hover:bg-red-100"
                          >
                            <FaTrash />
                          </button>

                          {imagem.principal === 1 ? (
                            <span className="absolute bottom-1 left-1 bg-green-900 text-white text-xs px-2 py-1 rounded">
                              Principal
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => definirComoPrincipal(imagem.id)}
                              className="absolute bottom-1 left-1 bg-white text-green-900 text-xs px-2 py-1 rounded shadow hover:bg-green-100"
                            >
                              Tornar principal
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {previews.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 mt-3">
                    {previews.map((previewUrl, index) => (
                      <img
                        key={previewUrl}
                        src={previewUrl}
                        alt={`Preview ${index + 1}`}
                        className="w-full h-24 rounded-xl object-cover"
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-gray-200"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={salvando}
                  className="px-4 py-2 rounded-xl bg-[#0E5617] text-white disabled:opacity-60"
                >
                  {salvando ? "Salvando..." : "Salvar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
