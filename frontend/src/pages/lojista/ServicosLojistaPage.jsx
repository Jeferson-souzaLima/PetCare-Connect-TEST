import { useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import api from "@/services/api";
import { enviarFotoServico, removerFotoServico } from "@/services/servicoService";
import { useMeusImpulsionamentos } from "@/hooks/useMeusImpulsionamentos";
import { formatarData } from "@/utils/formatadores";
import { contarPorSelo, FILTROS_SERVICO, filtrarPorNome, filtrarPorSelo, filtroValido, seloDoItem } from "@/utils/catalogoLojista";
import { prepararImagem } from "@/utils/prepararImagem";
import { CAMPO, ROTULO } from "@/components/lojista/estilosFormulario";
import { CartaoItemCatalogo } from "@/components/lojista/catalogo/CartaoItemCatalogo";
import { BarraCatalogo, CabecalhoCatalogo, DicaCatalogo, FiltrosCatalogo, ListaCatalogo } from "@/components/lojista/catalogo/ElementosCatalogo";
import { RetornoImpulsionamento, SeloImpulsionado } from "@/components/lojista/catalogo/Impulsionamento";
import { ModalImpulsionar } from "@/components/lojista/catalogo/ModalImpulsionar";
import { CampoFotoServico } from "@/components/lojista/catalogo/CampoFotoServico";
import { CamposFichaTecnica } from "@/components/lojista/catalogo/CamposFichaTecnica";
import { ModalImportacao } from "@/components/lojista/catalogo/ModalImportacao";
import { useFichaTecnicaServico } from "@/hooks/useFichaTecnica";
import { temEspecies } from "@/utils/fichaTecnica";
import { FotoServico } from "@/components/servicos/FotoServico";
import { useAuth } from "../../hooks/useAuth";

const ILUSTRACAO_SERVICOS = "/midia/site/home/categoria-servicos.webp";

const FORM_VAZIO = {
  nome: "",
  descricao: "",
  preco: "",
  duracao_min: "",
  ativo: 1,
  ficha: {},
};

/** Mensagem da API ("mensagem" ou "message") ou do preparo da imagem. */
function mensagemDoErro(erro, padrao) {
  return erro?.response?.data?.mensagem || erro?.response?.data?.message || erro?.message || padrao;
}

export default function ServicosLojistaPage() {
  const { usuario } = useAuth();
  // Logo da loja (carregada pelo layout do lojista): é o que aparece no serviço sem foto.
  const logo = useOutletContext()?.loja?.imagem;
  const [busca, setBusca] = useState("");
  // O filtro fica na URL (?filtro=inativo), como na lista de produtos.
  const [parametros, setParametros] = useSearchParams();
  const filtro = filtroValido(FILTROS_SERVICO, parametros.get("filtro"));
  const filtrar = (id) => setParametros(id === "todos" ? {} : { filtro: id }, { replace: true });
  const [arquivoFoto, setArquivoFoto] = useState(null);
  const [removendoFoto, setRemovendoFoto] = useState(false);

  const [servicos, setServicos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [servicoEditando, setServicoEditando] = useState(null);
  const [importando, setImportando] = useState(false);
  // Impulsionamento: { [servico_id]: data de fim } e o serviço com a compra aberta.
  const { impulsionados, aVenda } = useMeusImpulsionamentos("servico");
  const [servicoImpulsionando, setServicoImpulsionando] = useState(null);

  const { config: fichaConfig, erro: erroFicha } = useFichaTecnicaServico();
  const [form, setForm] = useState(FORM_VAZIO);

  // ===============================
  // CARREGAR SERVIÇOS
  // ===============================
  const carregarServicos = async () => {
    try {
      const res = await api.get("/servicos/meus");
      setServicos(res.data);
    } catch {
      console.error("Erro ao carregar serviços");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregarServicos();
  }, []);

  // ===============================
  // MODAL
  // ===============================
  const abrirNovo = () => {
    setServicoEditando(null);
    setArquivoFoto(null);
    setForm(FORM_VAZIO);
    setShowModal(true);
  };

  const editarServico = (servico) => {
    setServicoEditando(servico);
    setArquivoFoto(null);
    setForm({ ...servico, ficha: servico.ficha ?? {} });
    setShowModal(true);
  };

  // ===============================
  // SALVAR
  // ===============================
  const salvarServico = async (e) => {
    e.preventDefault();
    if (salvando) return;

    if (!temEspecies(form.ficha)) {
      alert("Na ficha técnica, escolha quais animais o serviço atende.");
      return;
    }

    setSalvando(true);
    try {
      // Prepara a foto antes de salvar: se ela não puder ser usada, nada é criado.
      const foto = arquivoFoto && (await prepararImagem(arquivoFoto));

      let servicoId = servicoEditando?.id;
      if (servicoEditando) {
        await api.put(`/servicos/${servicoId}`, form);
      } else {
        const res = await api.post("/servicos", form);
        servicoId = res.data.id;
      }

      if (foto) {
        try {
          await enviarFotoServico(servicoId, foto);
        } catch (erroFoto) {
          // O serviço já foi salvo: a tela passa a editá-lo, para tentar só a foto de novo sem duplicar.
          if (!servicoEditando) setServicoEditando({ ...form, id: servicoId, imagem: null });
          carregarServicos();
          alert(`Serviço salvo, mas a foto não foi enviada: ${mensagemDoErro(erroFoto, "tente de novo.")} Escolha a foto e salve de novo.`);
          return;
        }
      }

      setShowModal(false);
      carregarServicos();
    } catch (erro) {
      alert(mensagemDoErro(erro, "Erro ao salvar serviço."));
    } finally {
      setSalvando(false);
    }
  };

  // Tira a foto na hora: o serviço passa a mostrar a logo da loja.
  const removerFoto = async () => {
    if (!window.confirm("Remover a foto deste serviço? Os clientes passam a ver a logo da loja.")) return;
    setRemovendoFoto(true);
    try {
      await removerFotoServico(servicoEditando.id);
      setServicoEditando((atual) => ({ ...atual, imagem: null }));
      carregarServicos();
    } catch (erro) {
      alert(mensagemDoErro(erro, "Não foi possível remover a foto."));
    } finally {
      setRemovendoFoto(false);
    }
  };

  // ===============================
  // DELETAR
  // ===============================
  const deletarServico = async (servico) => {
    if (!window.confirm(`Deseja excluir "${servico.nome}"?`)) return;

    try {
      await api.delete(`/servicos/${servico.id}`);
      carregarServicos();
    } catch {
      alert("Erro ao deletar serviço");
    }
  };

  // ===============================
  // TOGGLE ATIVO
  // ===============================
  const toggleAtivo = async (servico) => {
    try {
      await api.put(`/servicos/${servico.id}`, {
        ...servico,
        ativo: servico.ativo ? 0 : 1,
      });
      carregarServicos();
    } catch (erro) {
      alert(erro.response?.data?.message || erro.response?.data?.mensagem || "Erro ao atualizar status.");
    }
  };

  if (!usuario) {
    return <p className="text-center mt-10">Usuário não logado.</p>;
  }

  const servicosVisiveis = filtrarPorSelo(filtrarPorNome(servicos, busca), filtro);

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 pb-12 pt-4 sm:pt-6">
      <CabecalhoCatalogo titulo="Meus Serviços" subtitulo="Gerencie os serviços da sua loja." imagem={ILUSTRACAO_SERVICOS} />
      <RetornoImpulsionamento />
      <BarraCatalogo rotuloNovo="Novo Serviço" aoNovo={abrirNovo} busca={busca} aoBuscar={setBusca} placeholder="Buscar serviço..." aoImportar={() => setImportando(true)} />

      {servicos.length > 0 && (
        <FiltrosCatalogo filtros={FILTROS_SERVICO} contagem={contarPorSelo(servicos)} ativo={filtro} aoFiltrar={filtrar} />
      )}

      <ListaCatalogo rotulo="Serviços" carregando={loading} total={servicos.length} itens={servicosVisiveis} busca={busca} vazio="Nenhum serviço cadastrado." semResultado="Nenhum serviço neste filtro.">
        {servicosVisiveis.map((servico) => (
          <CartaoItemCatalogo
            key={servico.id}
            item={servico}
            imagem={<FotoServico key={servico.imagem ?? "logo"} servico={{ ...servico, loja_imagem: logo }} className="h-24 w-24 shrink-0 rounded-xl border border-gray-200" />}
            detalhe={`${servico.duracao_min} min`}
            selo={seloDoItem(servico)}
            destaque={<SeloImpulsionado ate={impulsionados[servico.id]} />}
            aoEditar={editarServico}
            aoImpulsionar={Number(servico.ativo) ? setServicoImpulsionando : undefined}
            impulsionarEmBreve={!aVenda}
            aoAlternarAtivo={toggleAtivo}
            aoExcluir={deletarServico}
          />
        ))}
      </ListaCatalogo>

      <DicaCatalogo texto="Mantenha seus serviços, preços e durações atualizados para os clientes agendarem com confiança." />

      {importando && <ModalImportacao tipo="servicos" aoFechar={() => setImportando(false)} aoImportar={carregarServicos} />}

      {servicoImpulsionando && (
        <ModalImpulsionar
          tipo="servico"
          item={servicoImpulsionando}
          impulsionadoAte={impulsionados[servicoImpulsionando.id] && formatarData(impulsionados[servicoImpulsionando.id])}
          aoFechar={() => setServicoImpulsionando(null)}
        />
      )}

      {/* MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-center items-center p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-lg">
            <h2 className="text-xl font-bold mb-4 text-green-900">
              {servicoEditando ? "Editar Serviço" : "Novo Serviço"}
            </h2>

            <form onSubmit={salvarServico} className="space-y-4">

              <label className={ROTULO}>
                Nome do serviço
                <input
                  type="text"
                  placeholder="Ex.: Banho e tosa"
                  value={form.nome}
                  onChange={(e) =>
                    setForm({ ...form, nome: e.target.value })
                  }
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
                    placeholder="49,90"
                    value={form.preco}
                    onChange={(e) =>
                      setForm({ ...form, preco: e.target.value })
                    }
                    className={CAMPO}
                    required
                  />
                </label>

                <label className={ROTULO}>
                  Duração (min)
                  <input
                    type="number"
                    min="1"
                    max="1440"
                    step="1"
                    placeholder="30"
                    value={form.duracao_min}
                    onChange={(e) =>
                      setForm({ ...form, duracao_min: e.target.value })
                    }
                    className={CAMPO}
                    required
                  />
                </label>
              </div>

              <label className={ROTULO}>
                Descrição
                <textarea
                  placeholder="Conte o que está incluído no serviço."
                  value={form.descricao}
                  onChange={(e) =>
                    setForm({ ...form, descricao: e.target.value })
                  }
                  className={CAMPO}
                  rows={3}
                />
              </label>

              <section aria-labelledby="titulo-ficha-servico" className="space-y-4 rounded-xl bg-gray-50 p-3">
                <div>
                  <h3 id="titulo-ficha-servico" className="font-semibold text-green-900">Ficha técnica</h3>
                  <p className="text-xs text-gray-500">Ajuda o cliente a escolher. Só os campos preenchidos aparecem na loja.</p>
                </div>
                {fichaConfig ? (
                  <CamposFichaTecnica campos={fichaConfig.campos} ficha={form.ficha} aoMudar={(ficha) => setForm((atual) => ({ ...atual, ficha }))} />
                ) : (
                  <p className="text-sm text-gray-500">{erroFicha ? "Não foi possível carregar a ficha técnica. Recarregue a página." : "Carregando..."}</p>
                )}
              </section>

              <CampoFotoServico
                servico={servicoEditando}
                logo={logo}
                arquivo={arquivoFoto}
                aoEscolher={setArquivoFoto}
                aoRemover={removerFoto}
                removendo={removendoFoto}
              />

              <div className="flex justify-end gap-3">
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