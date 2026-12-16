/*
 * Ficha técnica de produtos e serviços: é a única lista de campos. O site busca em
 * GET /produtos/ficha-tecnica e GET /servicos/ficha-tecnica para montar o formulário do
 * lojista e a ficha que o cliente vê; a API só grava os campos e valores daqui.
 *
 * Tipos de campo:
 *   multipla    — lista de opções (várias)      → ["Pequeno", "Médio"]
 *   opcao       — uma das opções                → "M"
 *   texto       — até 120 caracteres
 *   texto_longo — até 2000 caracteres
 *   sim_nao     — true / false
 *   niveis      — números (0 a 1000) por item   → { proteina_bruta: 260 }
 * Campo vazio não é gravado. "especies" é comum a todos e obrigatório.
 */
const { ESPECIES, FASES_VIDA } = require('./catalogoPets');

const NOMES_ESPECIES = ESPECIES.map((especie) => especie.nome);
const PORTES = ['Mini', 'Pequeno', 'Médio', 'Grande', 'Gigante'];
const TAMANHOS = ['PP', 'P', 'M', 'G', 'GG', 'Único'];
const UNIDADES_CONTEUDO = [
    { id: 'g', rotulo: 'g' },
    { id: 'kg', rotulo: 'kg' },
    { id: 'ml', rotulo: 'ml' },
    { id: 'l', rotulo: 'L' },
    { id: 'un', rotulo: 'unidade(s)' }
];

const ESPECIES_CAMPO = { id: 'especies', rotulo: 'Indicado para', tipo: 'multipla', opcoes: NOMES_ESPECIES, obrigatorio: true };

// Níveis de garantia como no rótulo (MAPA): g/kg, com mínimo ou máximo.
const NIVEIS_GARANTIA = {
    id: 'niveis_garantia',
    rotulo: 'Níveis de garantia (g/kg)',
    tipo: 'niveis',
    itens: [
        { id: 'umidade', rotulo: 'Umidade (máx.)' },
        { id: 'proteina_bruta', rotulo: 'Proteína bruta (mín.)' },
        { id: 'extrato_etereo', rotulo: 'Extrato etéreo (mín.)' },
        { id: 'materia_fibrosa', rotulo: 'Matéria fibrosa (máx.)' },
        { id: 'materia_mineral', rotulo: 'Matéria mineral (máx.)' },
        { id: 'calcio_min', rotulo: 'Cálcio (mín.)' },
        { id: 'calcio_max', rotulo: 'Cálcio (máx.)' },
        { id: 'fosforo', rotulo: 'Fósforo (mín.)' }
    ]
};

const FASE_VIDA = { id: 'fase_vida', rotulo: 'Fase de vida', tipo: 'multipla', opcoes: FASES_VIDA.map((fase) => fase.rotulo) };
const PORTE = { id: 'porte', rotulo: 'Porte', tipo: 'multipla', opcoes: PORTES };
const TAMANHO = { id: 'tamanho', rotulo: 'Tamanho', tipo: 'opcao', opcoes: TAMANHOS };
const MATERIAL = { id: 'material', rotulo: 'Material', tipo: 'texto' };
const MODO_DE_USAR = { id: 'modo_de_usar', rotulo: 'Modo de usar', tipo: 'texto_longo' };
const INDICACAO = { id: 'indicacao', rotulo: 'Indicação', tipo: 'texto', exemplo: 'Ex.: pelos longos, pele sensível' };

const ALIMENTO = [
    FASE_VIDA,
    PORTE,
    { id: 'sabor', rotulo: 'Sabor', tipo: 'texto', exemplo: 'Ex.: frango e arroz' },
    NIVEIS_GARANTIA,
    { id: 'ingredientes', rotulo: 'Ingredientes (composição)', tipo: 'texto_longo' },
    MODO_DE_USAR
];
const HIGIENE = [INDICACAO, MODO_DE_USAR];
const USO_DIARIO = [
    TAMANHO,
    { id: 'medidas', rotulo: 'Medidas do produto', tipo: 'texto', exemplo: 'Ex.: 60 x 45 x 15 cm' },
    MATERIAL,
    { id: 'cor', rotulo: 'Cor', tipo: 'texto' }
];

/** Campos de cada categoria (pelo slug); categoria sem lista tem só as espécies. */
const CAMPOS_POR_CATEGORIA = {
    racoes: ALIMENTO,
    petiscos: ALIMENTO,
    'higiene-beleza': HIGIENE,
    'higiene-bucal': HIGIENE,
    'saude-veterinaria': [
        { id: 'faixa_peso', rotulo: 'Faixa de peso do pet', tipo: 'texto', exemplo: 'Ex.: 10 a 20 kg' },
        { id: 'exige_receita', rotulo: 'Venda sob prescrição veterinária', tipo: 'sim_nao' }
    ],
    brinquedos: [MATERIAL, TAMANHO, PORTE],
    'conforto-bem-estar': USO_DIARIO,
    acessorios: USO_DIARIO
};

const CAMPOS_SERVICO = [
    { ...ESPECIES_CAMPO, rotulo: 'Atende' },
    { ...PORTE, rotulo: 'Portes atendidos' },
    { id: 'inclui', rotulo: 'O que está incluso', tipo: 'texto_longo', exemplo: 'Ex.: banho, secagem, corte de unhas e limpeza de ouvidos' },
    { id: 'requisitos', rotulo: 'Requisitos', tipo: 'texto_longo', exemplo: 'Ex.: carteira de vacinação em dia' }
];

const camposDoProduto = (slug) => [ESPECIES_CAMPO, ...(CAMPOS_POR_CATEGORIA[slug] ?? [])];

module.exports = {
    CAMPOS_POR_CATEGORIA,
    CAMPOS_SERVICO,
    ESPECIES_CAMPO,
    UNIDADES_CONTEUDO,
    camposDoProduto
};
