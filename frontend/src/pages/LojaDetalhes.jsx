import { API_URL } from "@/services/apiUrl";
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { CalendarDays, Package, Store } from "lucide-react";
import { ApresentacaoLoja } from "../components/loja/ApresentacaoLoja";
import { AbasLoja } from "../components/loja/AbasLoja";
import { FaixaLojaSemPagamento } from "../components/loja/AvisoLojaSemPagamento";
import { ServicoCardLoja } from "../components/loja/ServicoCardLoja";
import { ProdutoCardHome } from "../components/home/ProdutoCardHome";

const SECOES = {
  produtos: {
    titulo: "Produtos da loja",
    subtitulo: "Confira os produtos disponíveis.",
    vazio: "Esta loja ainda não tem produtos cadastrados.",
    icone: Package,
    url: (id) => `${API_URL}/produtos/loja/${id}`,
  },
  servicos: {
    titulo: "Serviços da loja",
    subtitulo: "Confira os serviços disponíveis para agendamento.",
    vazio: "Esta loja ainda não tem serviços cadastrados.",
    icone: CalendarDays,
    url: (id) => `${API_URL}/servicos/loja/${id}`,
  },
};

const GRADE = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5";

function CaixaEstado({ children }) {
  return <div className="rounded-pc-card bg-white p-10 text-center shadow-pc-card">{children}</div>;
}

/**
 * Página de apresentação da loja (como no mockup): capa com a foto da loja, logo, nome e cidade;
 * abas Produtos | Serviços com tudo o que a loja oferece, nos cards da home.
 */
export default function LojaDetalhes() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loja, setLoja] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(null);

  const [aba, setAba] = useState("produtos");
  const [itens, setItens] = useState([]);
  const [carregandoItens, setCarregandoItens] = useState(false);

  useEffect(() => {
    let ativo = true;
    setLoading(true);
    setErro(null);
    fetch(`${API_URL}/lojas/${id}`)
      .then((resposta) => {
        if (!resposta.ok) throw new Error("Não foi possível carregar a loja.");
        return resposta.json();
      })
      .then((dados) => ativo && setLoja(dados))
      .catch((falha) => ativo && setErro(falha.message || "Erro ao carregar loja."))
      .finally(() => ativo && setLoading(false));
    return () => {
      ativo = false;
    };
  }, [id]);

  useEffect(() => {
    let ativo = true;
    setCarregandoItens(true);
    fetch(SECOES[aba].url(id))
      .then((resposta) => {
        if (!resposta.ok) throw new Error("Não foi possível carregar os itens.");
        return resposta.json();
      })
      .then((dados) => ativo && setItens(Array.isArray(dados) ? dados : []))
      .catch((falha) => {
        console.error("Erro ao carregar itens da loja:", falha?.message);
        if (ativo) setItens([]);
      })
      .finally(() => ativo && setCarregandoItens(false));
    return () => {
      ativo = false;
    };
  }, [aba, id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-pc-fundo px-4 py-12">
        <CaixaEstado>
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-green-100 border-t-pc-verde-700 motion-reduce:animate-none" />
          <p className="mt-4 text-sm text-pc-texto-suave">Carregando loja...</p>
        </CaixaEstado>
      </div>
    );
  }

  if (erro || !loja) {
    return (
      <div className="min-h-screen bg-pc-fundo px-4 py-16">
        <div className="mx-auto max-w-md">
          <CaixaEstado>
            <Store className="mx-auto h-10 w-10 text-red-600" aria-hidden="true" />
            <h1 className="mt-4 text-xl font-bold text-pc-texto">Não foi possível carregar a loja</h1>
            <p className="mt-2 text-sm text-pc-texto-suave">{erro || "Loja não encontrada."}</p>
            <button type="button" onClick={() => navigate(-1)} className="mt-6 w-full rounded-xl bg-pc-verde-700 py-3 font-semibold text-white hover:bg-pc-verde-900">
              Voltar
            </button>
          </CaixaEstado>
        </div>
      </div>
    );
  }

  // Sem Mercado Pago conectado a loja aparece, mas não vende nem agenda pelo site.
  const indisponivel = loja.recebe_online === false;
  const secao = SECOES[aba];
  const IconeVazio = secao.icone;
  // Os produtos vêm com a loja; os serviços, só com o id dela (o card usa a logo sem foto).
  const servicoComLoja = (servico) => ({ ...servico, loja_nome: loja.nome_fantasia, loja_imagem: loja.imagem });

  return (
    <div className="min-h-screen bg-pc-fundo pb-10">
      <ApresentacaoLoja loja={loja} aoVoltar={() => navigate(-1)} />

      <main className="mx-auto mt-5 max-w-7xl space-y-5 px-4 md:px-6">
        <AbasLoja aba={aba} aoTrocar={setAba} />

        {indisponivel && <FaixaLojaSemPagamento />}

        <section aria-labelledby="titulo-secao-loja">
          <h2 id="titulo-secao-loja" className="text-xl font-bold text-pc-texto md:text-2xl">
            {secao.titulo}
          </h2>
          <p className="mt-1 text-sm text-pc-texto-suave">{secao.subtitulo}</p>

          <div className="mt-4">
            {carregandoItens ? (
              <div className={GRADE} aria-busy="true" aria-label="Carregando">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-56 animate-pulse rounded-pc-card bg-white shadow-pc-card motion-reduce:animate-none" />
                ))}
              </div>
            ) : itens.length === 0 ? (
              <CaixaEstado>
                <IconeVazio className="mx-auto h-10 w-10 text-gray-300" aria-hidden="true" />
                <p className="mt-3 text-sm text-pc-texto-suave">{secao.vazio}</p>
              </CaixaEstado>
            ) : (
              <ul className={GRADE}>
                {itens.map((item) => (
                  <li key={item.id}>
                    {aba === "produtos" ? (
                      <ProdutoCardHome produto={item} indisponivel={indisponivel} />
                    ) : (
                      <ServicoCardLoja servico={servicoComLoja(item)} indisponivel={indisponivel} />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
