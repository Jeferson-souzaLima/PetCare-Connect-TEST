import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useCarrinho } from "../context/CarrinhoContext";
import { useAuth } from "../hooks/useAuth";
import { Footer } from "../components/layout/Footer";
import CarrinhoItem from "../components/cards/CarrinhoItem";
import CarrinhoVazio from "../components/carrinho/CarrinhoVazio";
import CabecalhoCarrinho from "../components/carrinho/CabecalhoCarrinho";
import OpcoesRecebimento from "../components/carrinho/OpcoesRecebimento";
import DadosContato from "../components/carrinho/DadosContato";
import EnderecoEntrega from "../components/carrinho/EnderecoEntrega";
import AvisoPagamento from "../components/carrinho/AvisoPagamento";
import ResumoPedido from "../components/carrinho/ResumoPedido";
import { LocalDoFrete } from "../components/entrega/LocalDoFrete";
import { useEntregaDaLoja } from "../hooks/useEntregaDaLoja";
import { useFreteEntrega } from "../hooks/useFreteEntrega";
import api from "../services/api";
import {
  enderecoEstaCompleto,
  extrairEndereco,
  normalizarEndereco as normalizar,
  validarEnderecoNormalizado,
} from "../utils/endereco";
import { formatarMoeda } from "../utils/formatadores";

export default function CarrinhoPage() {
  const navigate = useNavigate();

  const {
    carrinho,
    aumentarQuantidade,
    diminuirQuantidade,
    removerItem,
    modalidadeEntrega: retirada,
    setModalidadeEntrega: setRetirada,
  } = useCarrinho();

  const { usuario, token, atualizarUsuario } = useAuth();

  const [contato, setContato] = useState({
    nome: usuario?.nome || "",
    telefone: usuario?.telefone || "",
  });

  const [endereco, setEndereco] = useState(extrairEndereco(usuario));

  // Coordenadas do endereço salvo na conta: usadas no frete quando não há local definido no app.
  const [coordenadasConta, setCoordenadasConta] = useState(
    usuario?.latitude && usuario?.longitude
      ? {
          latitude: Number(usuario.latitude),
          longitude: Number(usuario.longitude),
        }
      : null
  );

  const [editandoEndereco, setEditandoEndereco] = useState(false);
  const [salvarNoPerfil, setSalvarNoPerfil] = useState(false);

  const [buscandoCep, setBuscandoCep] = useState(false);

  const [erro, setErro] = useState("");
  const [erroEndereco, setErroEndereco] = useState("");

  const [finalizando, setFinalizando] = useState(false);
  const [salvandoEndereco, setSalvandoEndereco] = useState(false);

  const entregaDisponivel = useEntregaDaLoja(carrinho.loja_id);
  const frete = useFreteEntrega({
    lojaId: carrinho.loja_id,
    ativo: retirada === "entrega" && entregaDisponivel,
    coordenadasConta,
  });

  // Loja que não entrega: a forma de receber volta para a retirada.
  useEffect(() => {
    if (!entregaDisponivel && retirada === "entrega") setRetirada("retirada");
  }, [entregaDisponivel, retirada, setRetirada]);

  /*
   * Carrega os dados mais recentes do perfil.
   */
  useEffect(() => {
    if (!token) return;

    let ativo = true;

    async function carregarPerfil() {
      try {
        const { data } = await api.get("/usuarios/me", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!ativo) return;

        const perfil = data.usuario || data;

        atualizarUsuario(perfil);

        setContato({
          nome: perfil.nome || "",
          telefone: perfil.telefone || "",
        });

        setEndereco(extrairEndereco(perfil));

        if (perfil.latitude && perfil.longitude) {
          setCoordenadasConta({
            latitude: Number(perfil.latitude),
            longitude: Number(perfil.longitude),
          });
        }
      } catch {
        /*
         * Se o perfil não puder ser carregado, o checkout continua
         * funcionando com os dados que eventualmente já existam.
         */
      }
    }

    carregarPerfil();

    return () => {
      ativo = false;
    };
  }, [token, atualizarUsuario]);

  /*
   * Verifica se existe um endereço completo salvo no perfil.
   */
  const possuiEnderecoPerfil = enderecoEstaCompleto(usuario);

  /*
   * Quantidade total de itens.
   */
  const quantidadeItens = carrinho.itens.reduce(
    (total, item) => total + Number(item.quantidade || 0),
    0
  );

  /*
   * Nome da loja do carrinho.
   */
  const nomeLoja = carrinho.itens[0]?.loja_nome || "Loja selecionada";

  /*
   * Totais.
   */
  const totalFormatado = formatarMoeda(carrinho.total);

  const totalComFrete =
    Number(carrinho.total || 0) +
    (retirada === "entrega" && frete.pronto ? Number(frete.frete) : 0);

  const totalComFreteFormatado = formatarMoeda(totalComFrete);

  /*
   * Normaliza endereço antes de enviar.
   */
  function normalizarEndereco() {
    return normalizar(endereco);
  }

  /*
   * Validação do endereço.
   */
  function validarEndereco() {
    const mensagem = validarEnderecoNormalizado(normalizarEndereco());

    setErroEndereco(mensagem);

    return !mensagem;
  }

  /*
   * Busca endereço pelo CEP usando o endpoint já existente.
   */
  async function buscarCep() {
    const cep = endereco.cep.replace(/\D/g, "");

    if (!/^\d{8}$/.test(cep)) {
      setErroEndereco("Informe um CEP válido para realizar a busca.");
      return;
    }

    setBuscandoCep(true);
    setErroEndereco("");

    try {
      const { data } = await api.get(`/cep/${cep}`);

      setEndereco((prev) => ({
        ...prev,
        cep: data.cep || prev.cep,
        logradouro: data.logradouro || "",
        bairro: data.bairro || "",
        cidade: data.cidade || "",
        uf: data.uf || "",
      }));
    } catch {
      setErroEndereco(
        "Não foi possível localizar esse CEP. Confira o número e tente novamente."
      );
    } finally {
      setBuscandoCep(false);
    }
  }

  /*
   * Salva o endereço no perfil quando o usuário optar por isso.
   * As coordenadas do novo endereço são achadas no mapa pela API.
   */
  async function aplicarEndereco() {
    setErro("");
    setErroEndereco("");

    if (!validarEndereco()) return;

    const enderecoNormalizado = normalizarEndereco();

    if (salvarNoPerfil) {
      setSalvandoEndereco(true);

      try {
        const { data } = await api.put(
          "/usuarios/me",
          enderecoNormalizado,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const perfil = data.usuario || data || enderecoNormalizado;
        atualizarUsuario(perfil);
        setCoordenadasConta(
          perfil.latitude != null && perfil.longitude != null
            ? { latitude: Number(perfil.latitude), longitude: Number(perfil.longitude) }
            : null
        );
      } catch (requestError) {
        setErro(
          requestError.response?.data?.mensagem ||
            "Não foi possível salvar o endereço no seu perfil."
        );

        setSalvandoEndereco(false);
        return;
      }

      setSalvandoEndereco(false);
    }

    setEditandoEndereco(false);
  }

  function cancelarEdicaoEndereco() {
    setEditandoEndereco(false);
    setErroEndereco("");
    setSalvarNoPerfil(false);

    setEndereco(extrairEndereco(usuario));
  }

  /*
   * Encerra o checkout.
   */
  async function finalizarPedido() {
    setErro("");

    if (!contato.nome.trim()) {
      setErro("Informe seu nome para contato.");
      return;
    }

    if (!contato.telefone.trim()) {
      setErro("Informe seu telefone para contato.");
      return;
    }

    let enderecoComCoordenadas = normalizarEndereco();

    if (retirada === "entrega") {
      if (!validarEndereco()) {
        setErro(erroEndereco || "Preencha corretamente o endereço.");
        return;
      }

      // O frete vai para o pagamento só depois de calculado para o local mostrado na tela.
      if (!frete.pronto) {
        setErro(frete.mensagem || "Defina o local da entrega para calcular o frete.");
        return;
      }

      enderecoComCoordenadas = {
        ...enderecoComCoordenadas,
        latitude: frete.local.latitude,
        longitude: frete.local.longitude,
      };
    }

    setFinalizando(true);

    try {
      const resposta = await api.post("/pedidos/checkout", {
        loja_id: carrinho.loja_id,

        itens: carrinho.itens.map((item) => ({
          produto_id: item.item_id,
          quantidade: item.quantidade,
        })),

        modalidade_entrega: retirada,

        contato,

        endereco: enderecoComCoordenadas,
      });

      window.location.assign(resposta.data.checkout_url);
    } catch (requestError) {
      setErro(
        requestError.response?.data?.mensagem ||
          "Não foi possível iniciar o pagamento."
      );

      setFinalizando(false);
    }
  }

  /*
   * Carrinho vazio.
   */
  if (!carrinho.itens.length) {
    return <CarrinhoVazio onExplorar={() => navigate("/")} />;
  }

  return (
    <div className="bg-[#EBE9E9] min-h-screen flex flex-col">
      <main className="flex-1">
        <div className="max-w-6xl mx-auto px-4 py-6 md:px-6 md:py-8">

          <CabecalhoCarrinho
            quantidadeItens={quantidadeItens}
            nomeLoja={nomeLoja}
          />

          {/* Desktop: itens e dados à esquerda; resumo e pagamento fixos à direita. */}
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
          <div className="min-w-0">
          {/* ITENS */}
          <section>
            <div className="space-y-4">
              {carrinho.itens.map((item) => (
                <CarrinhoItem
                  key={item.item_id}
                  item={item}
                  onIncrease={() =>
                    aumentarQuantidade(item.item_id)
                  }
                  onDecrease={() =>
                    diminuirQuantidade(item.item_id)
                  }
                  onRemove={() =>
                    removerItem(item.item_id)
                  }
                />
              ))}
            </div>
          </section>

          <OpcoesRecebimento
            retirada={retirada}
            entregaDisponivel={entregaDisponivel}
            onSelecionar={(opcao) => {
              setRetirada(opcao);
              setErro("");
            }}
          />

          <DadosContato contato={contato} setContato={setContato} />

          {retirada === "entrega" && (
            <EnderecoEntrega
              possuiEnderecoPerfil={possuiEnderecoPerfil}
              editandoEndereco={editandoEndereco}
              onAlterar={() => {
                setEditandoEndereco(true);
                setSalvarNoPerfil(true);
                setErroEndereco("");
              }}
              endereco={endereco}
              setEndereco={setEndereco}
              buscarCep={buscarCep}
              buscandoCep={buscandoCep}
              erroEndereco={erroEndereco}
              salvarNoPerfil={salvarNoPerfil}
              setSalvarNoPerfil={setSalvarNoPerfil}
              aplicarEndereco={aplicarEndereco}
              salvandoEndereco={salvandoEndereco}
              onCancelar={cancelarEdicaoEndereco}
            >
              <LocalDoFrete frete={frete} />
            </EnderecoEntrega>
          )}

          </div>

          <div className="lg:sticky lg:top-24 lg:[&>section:first-child]:mt-0">
          <AvisoPagamento />

          <ResumoPedido
            totalFormatado={totalFormatado}
            totalComFreteFormatado={totalComFreteFormatado}
            retirada={retirada}
            frete={frete}
            quantidadeItens={quantidadeItens}
            erro={erro}
            finalizando={finalizando}
            onFinalizar={finalizarPedido}
          />
          </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
