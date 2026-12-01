import { getMediaUrl, IMAGEM_PADRAO_PRODUTO } from "@/services/mediaUrl";
import { useEffect, useState } from "react";
import api from "@/services/api";
import { formatarMoeda } from "@/utils/formatadores";
import { CAMPO, CAMPO_ARQUIVO, ROTULO } from "@/components/lojista/estilosFormulario";
import { useAuth } from "../../hooks/useAuth";
import { FaArrowLeft, FaPlus, FaEdit, FaTrash, FaImage } from "react-icons/fa"; 
import { useNavigate } from "react-router-dom";
import { prepararImagens } from "@/utils/prepararImagem";

/** Mensagem da API ("mensagem" ou "message") ou do preparo da imagem. */
function mensagemDoErro(erro) {
  return erro?.response?.data?.mensagem || erro?.response?.data?.message || erro?.message || "Erro ao salvar produto.";
}

export default function ProdutosLojistaPage() {
  const { usuario, token } = useAuth();
  const navigate = useNavigate();
  const [produtos, setProdutos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState(null);

  const [form, setForm] = useState({
    nome: "",
    descricao: "",
    preco: "",
    estoque: "",
    ativo: 1,
  });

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
    setForm({
      nome: "",
      descricao: "",
      preco: "",
      estoque: "",
      ativo: 1,
    });
    setImagensFiles([]);
    setPreviews([]);
    setImagensExistentes([]);
    setShowModal(true);
  };

  const editarProduto = (produto) => {
    setProdutoEditando(produto);
    setForm(produto);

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

    setSalvando(true);
    try {
      // Prepara as imagens antes de criar o produto: se uma não puder ser usada, nada é criado.
      const imagensProntas = await prepararImagens(imagensFiles);

      let produtoId = produtoEditando?.id;
      if (produtoEditando) {
        await api.put(`/produtos/${produtoId}`, form);
      } else {
        const res = await api.post("/produtos", form);
        produtoId = res.data.id;
      }

      if (imagensProntas.length > 0) {
        try {
          const formData = new FormData();
          imagensProntas.forEach((file) => formData.append("imagens", file));
          await api.post(`/produtos/${produtoId}/imagens`, formData);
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
  const deletarProduto = async (id) => {
    if (!window.confirm("Deseja excluir este produto?")) return;
    await api.delete(`/produtos/${id}`);
    carregarProdutos();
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
      await api.put(`/produtos/${produto.id}`, {
        ...produto,
        ativo: produto.ativo ? 0 : 1,
      });

      carregarProdutos();
    } catch (erro) {
      alert(mensagemDoErro(erro));
    }
  };

  if (!usuario) {
    return <p className="text-center mt-10">Usuário não logado.</p>;
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">

      {/* HEADER */}
      <header className="rounded-b-3xl bg-gradient-to-r from-green-200 to-green-300 p-8 shadow-md sm:p-10">
        <button
          type="button"
          onClick={() => navigate("/perfil-lojista")}
          className="mb-5 flex items-center gap-2 text-sm font-semibold text-green-900 hover:underline"
        >
          <FaArrowLeft />
          Voltar ao painel
        </button>

        <h1 className="text-3xl font-bold text-green-900">
          Meus Produtos
        </h1>

        <p className="mt-2 text-green-800">
          Gerencie os produtos da sua loja.
        </p>
      </header>

      {/* BOTÃO NOVO */}
      <div className="px-4">
        <button
          onClick={abrirNovo}
          className="flex items-center gap-2 bg-[#0E5617] text-white px-4 py-2 rounded-xl hover:bg-green-800 transition"
        >
          <FaPlus />
          Novo Produto
        </button>
      </div>

      {/* LISTA */}
      <section className="grid gap-3 px-4">
        {loading ? (
          <p>Carregando...</p>
        ) : produtos.length === 0 ? (
          <p>Nenhum produto cadastrado.</p>
        ) : (
          produtos.map((produto) => (
            <div
              key={produto.id}
              className="flex justify-between items-center p-4 bg-white shadow rounded-xl hover:bg-green-50 transition"
            >
              <div className="flex gap-4 items-center">
                <img
                  src={getMediaUrl(produto.imagens?.[0]?.caminho, IMAGEM_PADRAO_PRODUTO)}
                  alt={produto.nome}
                  className="w-24 h-24 rounded-xl object-cover flex-shrink-0"
                />

                <div>
                  <p className="font-semibold text-green-900">{produto.nome}</p>
                  <p className="text-sm text-gray-600">
                    {formatarMoeda(produto.preco)} • {produto.estoque} em estoque
                  </p>
                  <span
                    className={`text-xs font-semibold ${
                      produto.ativo
                        ? "text-green-600"
                        : "text-red-500"
                    }`}
                  >
                    {produto.ativo ? "Ativo" : "Inativo"}
                  </span>
                  {/* Ativo e sem estoque: aparece na vitrine como esgotado. */}
                  {produto.ativo && Number(produto.estoque) <= 0 && (
                    <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                      Sem estoque
                    </span>
                  )}
                </div>
              </div>

              <div className="flex gap-3 text-green-900">
                <button
                  onClick={() => toggleAtivo(produto)}
                  className="text-xs bg-green-900 text-white px-2 py-1 rounded"
                >
                  {produto.ativo ? "Desativar" : "Ativar"}
                </button>
                <button onClick={() => editarProduto(produto)}>
                  <FaEdit />
                </button>
                <button onClick={() => deletarProduto(produto.id)}>
                  <FaTrash />
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      {/* MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-center items-center p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-lg">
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
                    value={form.estoque}
                    onChange={(e) => setForm({ ...form, estoque: e.target.value })}
                    className={CAMPO}
                  />
                </label>
              </div>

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
