import { useCallback, useEffect, useState } from "react";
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
import { useEnderecoEntrega } from "../hooks/useEnderecoEntrega";
import { useEntregaDaLoja } from "../hooks/useEntregaDaLoja";
import { useFreteEntrega } from "../hooks/useFreteEntrega";
import api from "../services/api";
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

  const { usuario } = useAuth();

  const [contato, setContato] = useState({
    nome: usuario?.nome || "",
    telefone: usuario?.telefone || "",
  });

  const carregarContato = useCallback(
    (perfil) => setContato({ nome: perfil.nome || "", telefone: perfil.telefone || "" }),
    []
  );
  const endereco = useEnderecoEntrega({ aoCarregarPerfil: carregarContato });

  const [erro, setErro] = useState("");

  const [finalizando, setFinalizando] = useState(false);

  const entregaDisponivel = useEntregaDaLoja(carrinho.loja_id);
  const frete = useFreteEntrega({
    lojaId: carrinho.loja_id,
    ativo: retirada === "entrega" && entregaDisponivel,
    endereco: endereco.escolhido,
  });

  // Loja que não entrega: a forma de receber volta para a retirada.
  useEffect(() => {
    if (!entregaDisponivel && retirada === "entrega") setRetirada("retirada");
  }, [entregaDisponivel, retirada, setRetirada]);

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

    // Só vai para o pagamento com o frete calculado para o endereço mostrado na tela.
    const comEntrega = retirada === "entrega";
    if (comEntrega && !frete.pronto) {
      setErro(frete.mensagem || "Informe o endereço de entrega para calcular o frete.");
      return;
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

        // A API recalcula o frete e recusa se for diferente do que está na tela.
        ...(comEntrega && {
          endereco: { ...endereco.escolhido, ...(frete.pontoConfirmado && { ponto_confirmado: frete.pontoConfirmado }) },
          frete_confirmado: frete.frete,
        }),
      });

      window.location.assign(resposta.data.checkout_url);
    } catch (requestError) {
      setErro(
        requestError.response?.data?.mensagem ||
          "Não foi possível iniciar o pagamento."
      );
      if (comEntrega && requestError.response?.status === 409) frete.recalcular();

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
            <EnderecoEntrega endereco={endereco} frete={frete} />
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
