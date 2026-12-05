import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Megaphone } from "lucide-react";
import api from "@/services/api";
import { listarMeusImpulsionamentos } from "@/services/impulsionamentoService";
import { formatarData } from "@/utils/formatadores";
import { filtrarPorNome, seloDoItem } from "@/utils/catalogoLojista";
import { imagemPadraoServico } from "@/utils/servicos";
import { CAMPO, ROTULO } from "@/components/lojista/estilosFormulario";
import { CartaoItemCatalogo } from "@/components/lojista/catalogo/CartaoItemCatalogo";
import { BarraCatalogo, CabecalhoCatalogo, DicaCatalogo, ListaCatalogo } from "@/components/lojista/catalogo/ElementosCatalogo";
import { ModalImpulsionar } from "@/components/lojista/catalogo/ModalImpulsionar";
import { useAuth } from "../../hooks/useAuth";

const ILUSTRACAO_SERVICOS = "/midia/site/home/categoria-servicos.webp";

/** Foto padrão do tipo do serviço (banho, tosa, vacina...); sem tipo, a ilustração de serviços. */
function ImagemServico({ nome }) {
  const foto = imagemPadraoServico(nome);
  return foto ? (
    <img src={foto.celular} alt="" loading="lazy" className={`h-24 w-24 shrink-0 rounded-xl object-cover ${foto.foco}`} />
  ) : (
    <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-pc-verde-100">
      <img src={ILUSTRACAO_SERVICOS} alt="" className="h-16 w-16 object-contain" />
    </span>
  );
}

// Volta do Mercado Pago depois de pagar o impulsionamento (?pagamento=...).
const RETORNO_PAGAMENTO = {
  sucesso: { classe: "bg-pc-verde-100 text-pc-verde-900", texto: "Pagamento recebido! O destaque começa assim que o Mercado Pago confirmar, normalmente em instantes." },
  pendente: { classe: "bg-amber-50 text-amber-900", texto: "Pagamento em análise. O destaque começa quando o Mercado Pago aprovar." },
  falha: { classe: "bg-red-50 text-red-800", texto: "O pagamento não foi concluído. Você pode tentar de novo pela engrenagem do serviço." },
};

/** Selo do serviço impulsionado agora (ou já comprado para começar depois). */
function SeloImpulsionado({ ate }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-pc-pill bg-pc-lima px-2.5 py-0.5 text-xs font-semibold text-pc-verde-900">
      <Megaphone size={12} aria-hidden="true" /> Impulsionado até {formatarData(ate)}
    </span>
  );
}

export default function ServicosLojistaPage() {
  const { usuario } = useAuth();
  const [busca, setBusca] = useState("");

  const [servicos, setServicos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [servicoEditando, setServicoEditando] = useState(null);
  // Impulsionamento: { [servico_id]: data de fim } e o serviço com a compra aberta.
  const [impulsionados, setImpulsionados] = useState({});
  const [servicoImpulsionando, setServicoImpulsionando] = useState(null);
  const [parametros, setParametros] = useSearchParams();
  const retorno = RETORNO_PAGAMENTO[parametros.get("pagamento")];

  const [form, setForm] = useState({
    nome: "",
    descricao: "",
    preco: "",
    duracao_min: "",
    ativo: 1,
  });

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
    listarMeusImpulsionamentos()
      .then((dados) => setImpulsionados(Object.fromEntries((dados?.servicos_impulsionados ?? []).map((s) => [s.servico_id, s.ate]))))
      .catch((erro) => console.error("Erro ao carregar impulsionamentos:", erro?.response?.status ?? erro?.message));
  }, []);

  // ===============================
  // MODAL
  // ===============================
  const abrirNovo = () => {
    setServicoEditando(null);
    setForm({
      nome: "",
      descricao: "",
      preco: "",
      duracao_min: "",
      ativo: 1,
    });
    setShowModal(true);
  };

  const editarServico = (servico) => {
    setServicoEditando(servico);
    setForm(servico);
    setShowModal(true);
  };

  // ===============================
  // SALVAR
  // ===============================
  const salvarServico = async (e) => {
    e.preventDefault();
    if (salvando) return;

    setSalvando(true);
    try {
      if (servicoEditando) {
        await api.put(`/servicos/${servicoEditando.id}`, form);
      } else {
        await api.post("/servicos", form);
      }

      setShowModal(false);
      carregarServicos();
    } catch (erro) {
      // A API de serviços responde em "message"; as demais, em "mensagem".
      alert(erro.response?.data?.message || erro.response?.data?.mensagem || "Erro ao salvar serviço.");
    } finally {
      setSalvando(false);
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

  const servicosVisiveis = filtrarPorNome(servicos, busca);

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 pb-12 pt-4 sm:pt-6">
      <CabecalhoCatalogo titulo="Meus Serviços" subtitulo="Gerencie os serviços da sua loja." imagem={ILUSTRACAO_SERVICOS} />
      {retorno && (
        <p role="status" className={`flex items-start justify-between gap-3 rounded-xl p-3 text-sm ${retorno.classe}`}>
          {retorno.texto}
          <button type="button" onClick={() => setParametros({}, { replace: true })} className="shrink-0 font-semibold underline">
            Ok
          </button>
        </p>
      )}
      <BarraCatalogo rotuloNovo="Novo Serviço" aoNovo={abrirNovo} busca={busca} aoBuscar={setBusca} placeholder="Buscar serviço..." />

      <ListaCatalogo rotulo="Serviços" carregando={loading} total={servicos.length} itens={servicosVisiveis} busca={busca} vazio="Nenhum serviço cadastrado.">
        {servicosVisiveis.map((servico) => (
          <CartaoItemCatalogo
            key={servico.id}
            item={servico}
            imagem={<ImagemServico nome={servico.nome} />}
            detalhe={`${servico.duracao_min} min`}
            selo={seloDoItem(servico)}
            destaque={impulsionados[servico.id] && <SeloImpulsionado ate={impulsionados[servico.id]} />}
            aoEditar={editarServico}
            aoImpulsionar={Number(servico.ativo) ? setServicoImpulsionando : undefined}
            aoAlternarAtivo={toggleAtivo}
            aoExcluir={deletarServico}
          />
        ))}
      </ListaCatalogo>

      <DicaCatalogo texto="Mantenha seus serviços, preços e durações atualizados para os clientes agendarem com confiança." />

      {servicoImpulsionando && (
        <ModalImpulsionar
          servico={servicoImpulsionando}
          impulsionadoAte={impulsionados[servicoImpulsionando.id] && formatarData(impulsionados[servicoImpulsionando.id])}
          aoFechar={() => setServicoImpulsionando(null)}
        />
      )}

      {/* MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-center items-center p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-lg">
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