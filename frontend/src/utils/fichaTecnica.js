// Ficha técnica de produtos e serviços (sem React), testada em fichaTecnica.test.js.
// A lista de campos vem da API (GET /produtos/ficha-tecnica e /servicos/ficha-tecnica).

const vazio = (valor) => valor === undefined || valor === null || valor === "" || (Array.isArray(valor) && valor.length === 0);
const numeroBR = (valor, casas = 3) => Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: casas });

/** Campos do produto: as espécies (de todos) e os da categoria. */
export function camposDoProduto(config, slug) {
  return config ? [config.especies, ...(config.porCategoria?.[slug] ?? [])] : [];
}

/**
 * Linhas da ficha para o cliente, só com o que foi preenchido: { id, rotulo, valor }.
 * Texto longo vem com tipo "texto_longo"; níveis de garantia, com tipo "niveis" e os itens.
 */
export function linhasDaFicha(campos, ficha) {
  if (!ficha) return [];
  return campos.flatMap((campo) => {
    const valor = ficha[campo.id];
    if (vazio(valor)) return [];
    const linha = { id: campo.id, rotulo: campo.rotulo };
    switch (campo.tipo) {
      case "multipla":
        return Array.isArray(valor) ? [{ ...linha, valor: valor.join(", ") }] : [];
      case "sim_nao":
        return [{ ...linha, valor: valor ? "Sim" : "Não" }];
      case "texto_longo":
        return [{ ...linha, valor, tipo: "texto_longo" }];
      case "niveis": {
        const itens = (campo.itens ?? [])
          .filter((item) => !vazio(valor[item.id]))
          .map((item) => ({ rotulo: item.rotulo, valor: numeroBR(valor[item.id], 2) }));
        return itens.length ? [{ ...linha, tipo: "niveis", itens }] : [];
      }
      default:
        return [{ ...linha, valor: String(valor) }];
    }
  });
}

/** "15 kg", "500 ml", "1 unidade(s)" (null sem conteúdo). */
export function formatarConteudo(valor, unidade, unidades) {
  if (vazio(valor) || !unidade) return null;
  const rotulo = unidades?.find((u) => u.id === unidade)?.rotulo ?? unidade;
  return `${numeroBR(valor)} ${rotulo}`;
}

const MEDIDAS = [
  ["altura_cm", "Altura"],
  ["largura_cm", "Largura"],
  ["comprimento_cm", "Comprimento"],
];

/** Medidas da embalagem: as três juntas ("30 x 20 x 10 cm") ou só as preenchidas. */
function linhasDeMedidas(produto) {
  const preenchidas = MEDIDAS.filter(([campo]) => !vazio(produto[campo]));
  if (preenchidas.length === MEDIDAS.length) {
    const valor = `${MEDIDAS.map(([campo]) => numeroBR(produto[campo], 1)).join(" x ")} cm`;
    return [{ id: "medidas", rotulo: "Embalagem (A x L x C)", valor }];
  }
  return preenchidas.map(([campo, rotulo]) => ({ id: campo, rotulo: `${rotulo} da embalagem`, valor: `${numeroBR(produto[campo], 1)} cm` }));
}

/**
 * Ficha do produto para o cliente: marca e conteúdo, os campos da categoria e, por último,
 * peso, medidas e código de barras da embalagem.
 */
export function linhasDoProduto(produto, config) {
  const principais = [
    { id: "marca", rotulo: "Marca", valor: produto.marca },
    { id: "conteudo", rotulo: "Conteúdo", valor: formatarConteudo(produto.conteudo_valor, produto.conteudo_unidade, config?.unidades) },
  ];
  const peso = vazio(produto.peso_kg) ? [] : [{ id: "peso_kg", rotulo: "Peso da embalagem", valor: `${numeroBR(produto.peso_kg)} kg` }];
  const codigo = vazio(produto.codigo_barras) ? [] : [{ id: "codigo_barras", rotulo: "Código de barras", valor: produto.codigo_barras }];
  return [
    ...principais.filter((linha) => !vazio(linha.valor)),
    ...linhasDaFicha(camposDoProduto(config, produto.categoria?.slug), produto.ficha),
    ...peso,
    ...linhasDeMedidas(produto),
    ...codigo,
  ];
}

const CAMPOS_COMUNS = ["sku", "marca", "conteudo_valor", "conteudo_unidade", "codigo_barras", "peso_kg", "altura_cm", "largura_cm", "comprimento_cm"];
const NUMERICOS = ["conteudo_valor", "peso_kg", "altura_cm", "largura_cm", "comprimento_cm"];

/** Ficha de um produto novo no formulário do lojista. */
export const FICHA_VAZIA_PRODUTO = { ...Object.fromEntries(CAMPOS_COMUNS.map((campo) => [campo, ""])), ficha: {} };

/** Ficha do produto no formulário: vazio no lugar de nulo e números como o lojista digita ("15", não "15.00"). */
export function fichaDoProdutoNoForm(produto) {
  const comuns = CAMPOS_COMUNS.map((campo) => {
    const valor = produto[campo];
    if (vazio(valor)) return [campo, ""];
    return [campo, NUMERICOS.includes(campo) ? String(Number(valor)) : valor];
  });
  return { ...Object.fromEntries(comuns), ficha: produto.ficha ?? {} };
}

/** A ficha tem as espécies (obrigatórias em produtos e serviços novos)? */
export const temEspecies = (ficha) => Array.isArray(ficha?.especies) && ficha.especies.length > 0;
