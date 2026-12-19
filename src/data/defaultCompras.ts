import type { ShoppingCategory, ShoppingItem } from '../types';

export const SUBCATEGORIAS_POR_CATEGORIA: Record<ShoppingCategory, string[]> = {
  mercado: [
    'Mercearia e Despensa',
    'Açougue e Peixaria',
    'Frios e Laticínios',
    'Hortifrúti',
    'Padaria e Café da Manhã',
    'Bebidas',
    'Higiene Pessoal',
    'Limpeza e Utilidades',
  ],
  farmacia: ['Medicamentos', 'Higiene e Cuidados', 'Vitaminas e Suplementos', 'Primeiros Socorros'],
  casa: ['Limpeza Pesada', 'Lavanderia', 'Organização', 'Utilidades e Manutenção'],
  pet: ['Ração e Petiscos', 'Higiene Pet', 'Acessórios e Brinquedos', 'Saúde Pet'],
  eletronicos: ['Cabos e Adaptadores', 'Pilhas e Baterias', 'Acessórios Casa', 'Periféricos'],
  outros: ['Geral', 'Presentes', 'Papelaria'],
};

const rawSupermercadoSeed: Array<{
  subcategoria: string;
  nome: string;
  quantidade: string;
  observacoes?: string;
}> = [
  // Mercearia e Despensa
  { subcategoria: 'Mercearia e Despensa', nome: 'Arroz branco ou parboilizado', quantidade: '5 kg' },
  { subcategoria: 'Mercearia e Despensa', nome: 'Feijão carioca ou preto', quantidade: '2 kg' },
  { subcategoria: 'Mercearia e Despensa', nome: 'Macarrão (espaguete e parafuso)', quantidade: '2 pacotes' },
  { subcategoria: 'Mercearia e Despensa', nome: 'Óleo de soja ou girassol', quantidade: '2 unidades' },
  { subcategoria: 'Mercearia e Despensa', nome: 'Azeite de oliva extra virgem', quantidade: '500 ml' },
  { subcategoria: 'Mercearia e Despensa', nome: 'Açúcar refinado ou demerara', quantidade: '2 kg' },
  { subcategoria: 'Mercearia e Despensa', nome: 'Sal refinado', quantidade: '1 kg' },
  { subcategoria: 'Mercearia e Despensa', nome: 'Farinha de trigo', quantidade: '1 kg' },
  { subcategoria: 'Mercearia e Despensa', nome: 'Molho de tomate', quantidade: '4 sachês ou latas' },
  { subcategoria: 'Mercearia e Despensa', nome: 'Milho verde e ervilha em conserva', quantidade: '2 latas' },
  { subcategoria: 'Mercearia e Despensa', nome: 'Atum ou sardinha em lata', quantidade: '2 unidades' },
  {
    subcategoria: 'Mercearia e Despensa',
    nome: 'Temperos secos',
    quantidade: '1 kit',
    observacoes: 'Alho desidratado, orégano, pimenta',
  },

  // Açougue e Peixaria
  { subcategoria: 'Açougue e Peixaria', nome: 'Peito de frango', quantidade: '2 kg' },
  { subcategoria: 'Açougue e Peixaria', nome: 'Carne bovina moída (patinho ou acém)', quantidade: '1,5 kg' },
  {
    subcategoria: 'Açougue e Peixaria',
    nome: 'Carne bovina para bife ou panela',
    quantidade: '1,5 kg',
    observacoes: 'Coxão mole ou alcatra',
  },
  { subcategoria: 'Açougue e Peixaria', nome: 'Carne suína (lombo ou bisteca)', quantidade: '1 kg' },
  { subcategoria: 'Açougue e Peixaria', nome: 'Linguiça toscana ou calabresa', quantidade: '1 kg' },
  {
    subcategoria: 'Açougue e Peixaria',
    nome: 'Filé de peixe congelado (tilápia ou merluza)',
    quantidade: '800 g',
  },

  // Frios e Laticínios
  { subcategoria: 'Frios e Laticínios', nome: 'Ovos brancos ou vermelhos', quantidade: '2 dúzias / 30 un' },
  { subcategoria: 'Frios e Laticínios', nome: 'Leite integral ou semidesnatado', quantidade: '12 litros' },
  { subcategoria: 'Frios e Laticínios', nome: 'Queijo muçarela fatiado', quantidade: '500 g' },
  { subcategoria: 'Frios e Laticínios', nome: 'Presunto ou peito de peru fatiado', quantidade: '400 g' },
  { subcategoria: 'Frios e Laticínios', nome: 'Requeijão cremoso', quantidade: '2 copos' },
  { subcategoria: 'Frios e Laticínios', nome: 'Manteiga ou margarina', quantidade: '1 pote' },
  { subcategoria: 'Frios e Laticínios', nome: 'Iogurte natural ou bandejas de iogurte', quantidade: '2 unidades' },
  {
    subcategoria: 'Frios e Laticínios',
    nome: 'Creme de leite e leite condensado',
    quantidade: '2 caixinhas de cada',
  },

  // Hortifrúti
  { subcategoria: 'Hortifrúti', nome: 'Batata inglesa', quantidade: '2 kg' },
  { subcategoria: 'Hortifrúti', nome: 'Cebola e Alho', quantidade: '1,5 kg + 2 cabeças' },
  { subcategoria: 'Hortifrúti', nome: 'Tomate', quantidade: '1,5 kg' },
  { subcategoria: 'Hortifrúti', nome: 'Cenoura', quantidade: '1 kg' },
  {
    subcategoria: 'Hortifrúti',
    nome: 'Folhas verdes (alface, rúcula ou couve)',
    quantidade: 'Semanal',
    observacoes: 'Compras semanais',
  },
  { subcategoria: 'Hortifrúti', nome: 'Banana', quantidade: '1 dúzia' },
  { subcategoria: 'Hortifrúti', nome: 'Maçã', quantidade: '1 kg' },
  { subcategoria: 'Hortifrúti', nome: 'Laranja ou mamão', quantidade: '1,5 kg' },

  // Padaria e Café da Manhã
  { subcategoria: 'Padaria e Café da Manhã', nome: 'Café em pó', quantidade: '2 pacotes de 500 g' },
  { subcategoria: 'Padaria e Café da Manhã', nome: 'Pão de forma integral ou tradicional', quantidade: '2 pacotes' },
  { subcategoria: 'Padaria e Café da Manhã', nome: 'Biscoito cream cracker ou água e sal', quantidade: '2 pacotes' },
  { subcategoria: 'Padaria e Café da Manhã', nome: 'Biscoito doce ou recheado', quantidade: '2 pacotes' },
  { subcategoria: 'Padaria e Café da Manhã', nome: 'Aveia em flocos ou granola', quantidade: '1 pacote' },

  // Bebidas
  { subcategoria: 'Bebidas', nome: 'Suco de caixa ou integral', quantidade: '3 litros' },
  { subcategoria: 'Bebidas', nome: 'Refrigerante ou água com gás', quantidade: '2 unidades' },

  // Higiene Pessoal
  {
    subcategoria: 'Higiene Pessoal',
    nome: 'Papel higiênico folha dupla',
    quantidade: '1 pct (12 ou 16 rolos)',
  },
  { subcategoria: 'Higiene Pessoal', nome: 'Sabonete', quantidade: '6 unidades' },
  { subcategoria: 'Higiene Pessoal', nome: 'Creme dental', quantidade: '3 tubos' },
  { subcategoria: 'Higiene Pessoal', nome: 'Shampoo e condicionador', quantidade: '1 de cada' },
  { subcategoria: 'Higiene Pessoal', nome: 'Desodorante', quantidade: '2 unidades' },

  // Limpeza e Utilidades
  {
    subcategoria: 'Limpeza e Utilidades',
    nome: 'Sabão em pó ou líquido para roupas',
    quantidade: '1 emb. (1,6 kg ou 2 L)',
  },
  { subcategoria: 'Limpeza e Utilidades', nome: 'Amaciante', quantidade: '1 frasco de 2 L' },
  { subcategoria: 'Limpeza e Utilidades', nome: 'Detergente líquido', quantidade: '4 frascos' },
  { subcategoria: 'Limpeza e Utilidades', nome: 'Água sanitária', quantidade: '2 litros' },
  { subcategoria: 'Limpeza e Utilidades', nome: 'Desinfetante', quantidade: '2 litros' },
  { subcategoria: 'Limpeza e Utilidades', nome: 'Limpador multiuso', quantidade: '1 frasco' },
  {
    subcategoria: 'Limpeza e Utilidades',
    nome: 'Esponja de louça e pano de limpeza',
    quantidade: '1 pct (3 ou 4) + pano',
  },
  { subcategoria: 'Limpeza e Utilidades', nome: 'Papel toalha', quantidade: '1 pacote com 2 rolos' },
  { subcategoria: 'Limpeza e Utilidades', nome: 'Sacos de lixo (15 L e 50 L)', quantidade: '1 kit' },
];

export const DEFAULT_COMPRAS_SUPERMERCADO: ShoppingItem[] = rawSupermercadoSeed.map((row, idx) => ({
  id: 10001 + idx,
  nome: row.nome,
  categoria: 'mercado',
  subcategoria: row.subcategoria,
  quantidade: '',
  prioridade: 'normal',
  observacoes: row.observacoes,
  comprado: false,
}));
