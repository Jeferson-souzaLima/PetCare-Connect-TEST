import EnderecoEntrega from "../carrinho/EnderecoEntrega";

/** Busca e entrega do pet: um valor só (buscar e devolver), calculado para o endereço que a loja recebe. */
export default function EnderecoBuscaEntrega({ endereco, frete }) {
  return (
    <EnderecoEntrega
      endereco={endereco}
      frete={frete}
      titulo="Onde buscar o pet?"
      descricao="É um valor só: a loja busca seu pet e o devolve no mesmo endereço depois do atendimento."
      className="mt-4"
    />
  );
}
