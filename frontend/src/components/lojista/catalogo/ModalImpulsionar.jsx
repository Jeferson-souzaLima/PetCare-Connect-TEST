import { useEffect, useId, useState } from "react";
import { Megaphone, X } from "lucide-react";
import { comprarImpulsionamento, listarPlanosImpulsionamento } from "@/services/impulsionamentoService";
import { formatarMoeda } from "@/utils/formatadores";

const mensagemDoErro = (erro) => erro?.response?.data?.mensagem || "Não foi possível iniciar o pagamento. Tente novamente.";

const TEXTOS = {
  servico: { nome: "serviço", pagina: "Serviços" },
  produto: { nome: "produto", pagina: "Produtos", aviso: "Se o estoque acabar, o anúncio some até você repor, e os dias continuam contando." },
};

/**
 * Compra do impulsionamento de um serviço ou produto (tipo): escolhe o plano e vai para o
 * Mercado Pago (pagamento na conta da PetCare). Depois de aprovado, o item aparece em banner
 * "Patrocinado" no feed da home e no topo da página Serviços ou Produtos.
 */
export function ModalImpulsionar({ tipo, item, impulsionadoAte, aoFechar }) {
  const tituloId = useId();
  const textos = TEXTOS[tipo];
  const [planos, setPlanos] = useState(null);
  const [planoId, setPlanoId] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let vivo = true;
    listarPlanosImpulsionamento()
      .then((lista) => {
        if (!vivo) return;
        setPlanos(lista);
        setPlanoId(lista[0]?.id ?? null);
      })
      .catch((falha) => {
        if (!vivo) return;
        setPlanos([]);
        setErro(mensagemDoErro(falha));
      });
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    const fecharEsc = (evento) => evento.key === "Escape" && !enviando && aoFechar();
    document.addEventListener("keydown", fecharEsc);
    return () => document.removeEventListener("keydown", fecharEsc);
  }, [aoFechar, enviando]);

  async function pagar() {
    if (!planoId || enviando) return;
    setEnviando(true);
    setErro("");
    try {
      const { checkout_url: checkoutUrl } = await comprarImpulsionamento({ tipo, itemId: item.id, planoId });
      window.location.href = checkoutUrl;
    } catch (falha) {
      setErro(mensagemDoErro(falha));
      setEnviando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={() => !enviando && aoFechar()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        onClick={(evento) => evento.stopPropagation()}
        className="w-full max-w-md rounded-t-[28px] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-[28px] sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-pc-verde-100">
            <Megaphone aria-hidden="true" className="h-6 w-6 text-pc-verde-700" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={tituloId} className="text-xl font-bold text-pc-verde-900">Impulsionar {textos.nome}</h2>
            <p className="truncate text-sm text-pc-texto-suave">{item.nome}</p>
          </div>
          <button type="button" onClick={aoFechar} disabled={enviando} aria-label="Fechar" className="rounded-full p-2 text-pc-texto-suave hover:bg-pc-fundo">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <p className="mt-4 text-sm text-pc-texto">
          Seu {textos.nome} aparece em destaque, com foto grande e o selo <strong>Patrocinado</strong>, no feed da página inicial e no topo da
          página {textos.pagina}, primeiro para os clientes mais perto da sua loja.
        </p>
        {textos.aviso && <p className="mt-2 text-sm text-pc-texto-suave">{textos.aviso}</p>}
        {impulsionadoAte && (
          <p className="mt-2 rounded-xl bg-pc-verde-100 p-3 text-sm text-pc-verde-900">
            Este {textos.nome} já está impulsionado até {impulsionadoAte}. O novo período começa quando o atual acabar.
          </p>
        )}

        <fieldset className="mt-4 grid gap-2">
          <legend className="sr-only">Plano</legend>
          {planos === null && <p className="text-sm text-pc-texto-suave">Carregando planos...</p>}
          {planos?.map((plano) => (
            <label
              key={plano.id}
              className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 ${planoId === plano.id ? "border-pc-verde-700 bg-pc-verde-100/60" : "border-gray-200"}`}
            >
              <input type="radio" name="plano" value={plano.id} checked={planoId === plano.id} onChange={() => setPlanoId(plano.id)} className="h-4 w-4 accent-[#17790F]" />
              <span className="flex-1">
                <span className="block font-bold text-pc-texto">{plano.nome}</span>
                <span className="text-xs text-pc-texto-suave">{formatarMoeda(plano.preco / plano.dias)} por dia</span>
              </span>
              <span className="font-bold text-pc-verde-900">{formatarMoeda(plano.preco)}</span>
            </label>
          ))}
        </fieldset>

        {erro && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{erro}</p>}

        <button
          type="button"
          onClick={pagar}
          disabled={!planoId || enviando}
          className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center rounded-pc-pill bg-pc-verde-900 font-semibold text-white hover:bg-pc-verde-700 disabled:opacity-50"
        >
          {enviando ? "Abrindo o Mercado Pago..." : "Pagar com Mercado Pago"}
        </button>
        <p className="mt-2 text-center text-xs text-pc-texto-suave">O destaque começa assim que o pagamento for aprovado.</p>
      </div>
    </div>
  );
}
