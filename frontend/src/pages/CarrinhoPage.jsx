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
import RevisaoPedido from "../components/carrinho/RevisaoPedido";
import { IndicadorEtapas } from "../components/compra/IndicadorEtapas";
import { NavegacaoEtapas } from "../components/compra/NavegacaoEtapas";
import { AvisoEtapaPendente } from "../components/compra/AvisoEtapaPendente";
import { useEnderecoEntrega } from "../hooks/useEnderecoEntrega";
import { useEntregaDaLoja } from "../hooks/useEntregaDaLoja";
import { useEtapas } from "../hooks/useEtapas";
import { useFreteEntrega } from "../hooks/useFreteEntrega";
import api from "../services/api";
import { formatarMoeda } from "../utils/formatadores";
import { ETAPAS_CARRINHO, pendenciasCarrinho } from "../utils/etapasCompra";

const ITENS = 0;
const ENTREGA = 1;
const CONTATO = 2;

/**
 * Carrinho em etapas: itens, entrega, contato e revisão. O botão de pagamento só aparece na
 * revisão, com todas as etapas completas; a API confere tudo de novo (inclusive o frete).
 */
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

  const pendencias = pendenciasCarrinho({ itens: carrinho.itens, modalidade: retirada, frete, contato });
  const etapas = useEtapas(pendencias);

  // Loja que não entrega: a forma de receber volta para a retirada.
  useEffect(() => {
    if (!entregaDisponivel && retirada === "entrega") setRetirada("retirada");
  }, [entregaDisponivel, retirada, setRetirada]);

  const quantidadeItens = carrinho.itens.reduce(
    (total, item) => total + Number(item.quantidade || 0),
    0
  );

  const nomeLoja = carrinho.itens[0]?.loja_nome || "Loja selecionada";

  const totalFormatado = formatarMoeda(carrinho.total);

  const totalComFrete =
    Number(carrinho.total || 0) +
    (retirada === "entrega" && frete.pronto ? Number(frete.frete) : 0);

  const totalComFreteFormatado = formatarMoeda(totalComFrete);

  async function finalizarPedido() {
    setErro("");
    if (!etapas.ultima || etapas.pendenteAntes !== -1) return;

    const comEntrega = retirada === "entrega";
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

  if (!carrinho.itens.length) {
    return <CarrinhoVazio onExplorar={() => navigate("/")} />;
  }

  const resumo = {
    totalFormatado,
    totalComFreteFormatado,
    retirada,
    frete,
    quantidadeItens,
  };

  return (
    <div className="bg-[#EBE9E9] min-h-screen flex flex-col">
      <main className="flex-1">
        <div className="max-w-6xl mx-auto px-4 py-6 md:px-6 md:py-8">

          <CabecalhoCarrinho
            quantidadeItens={quantidadeItens}
            nomeLoja={nomeLoja}
          />

          <IndicadorEtapas ref={etapas.topoRef} etapas={ETAPAS_CARRINHO} atual={etapas.atual} aoIr={etapas.irPara} />

          {/* Desktop: a etapa à esquerda; o resumo (e, na revisão, o pagamento) fixo à direita. */}
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
          <div className="min-w-0">
          {etapas.atual === ITENS && (
            <section aria-label="Itens do pedido" className="space-y-4">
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
            </section>
          )}

          {etapas.atual === ENTREGA && (
            <div className="[&>section:first-child]:mt-0">
              <OpcoesRecebimento
                retirada={retirada}
                entregaDisponivel={entregaDisponivel}
                onSelecionar={setRetirada}
              />

              {retirada === "entrega" && (
                <EnderecoEntrega endereco={endereco} frete={frete} />
              )}
            </div>
          )}

          {etapas.atual === CONTATO && (
            <div className="[&>section]:mt-0">
              <DadosContato contato={contato} setContato={setContato} />
            </div>
          )}

          {etapas.ultima ? (
            <>
              {etapas.pendenteAntes !== -1 && (
                <AvisoEtapaPendente
                  etapa={ETAPAS_CARRINHO[etapas.pendenteAntes]}
                  mensagem={pendencias[etapas.pendenteAntes]}
                  aoIr={() => etapas.irPara(etapas.pendenteAntes)}
                />
              )}
              <RevisaoPedido
                itens={carrinho.itens}
                nomeLoja={nomeLoja}
                retirada={retirada}
                endereco={endereco.escolhido}
                frete={frete}
                contato={contato}
                aoAlterar={etapas.irPara}
              />
            </>
          ) : (
            <NavegacaoEtapas
              etapas={ETAPAS_CARRINHO}
              atual={etapas.atual}
              aviso={etapas.aviso}
              aoContinuar={etapas.continuar}
              aoVoltar={etapas.voltar}
            />
          )}
          </div>

          {etapas.ultima ? (
            <div className="lg:sticky lg:top-24 lg:[&>section:first-child]:mt-0">
              <AvisoPagamento />

              <ResumoPedido
                {...resumo}
                erro={erro}
                finalizando={finalizando}
                podeFinalizar={etapas.pendenteAntes === -1}
                onFinalizar={finalizarPedido}
              />
            </div>
          ) : (
            <div className="hidden lg:block lg:sticky lg:top-24 lg:[&>section:first-child]:mt-0">
              <ResumoPedido {...resumo} />
            </div>
          )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
