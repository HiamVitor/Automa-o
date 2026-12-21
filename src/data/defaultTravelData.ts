import type { PackingItem, TabId, TravelChecklistItem } from '../types';

export const DEFAULT_PACKING_TEMPLATE: PackingItem[] = [
  { id: 1, nome: 'RG / CNH / Passaporte', categoria: 'Documentos', empacotado: false },
  { id: 2, nome: 'Cartões e dinheiro', categoria: 'Documentos', empacotado: false },
  { id: 3, nome: 'Comprovantes de reserva', categoria: 'Documentos', empacotado: false },
  { id: 4, nome: 'Camisetas / blusas', categoria: 'Roupas', empacotado: false },
  { id: 5, nome: 'Calças / bermudas', categoria: 'Roupas', empacotado: false },
  { id: 6, nome: 'Roupas íntimas e meias', categoria: 'Roupas', empacotado: false },
  { id: 7, nome: 'Pijama e casaco', categoria: 'Roupas', empacotado: false },
  { id: 8, nome: 'Tênis confortável / chinelo', categoria: 'Calçados', empacotado: false },
  { id: 9, nome: 'Escova e pasta de dentes', categoria: 'Higiene', empacotado: false },
  { id: 10, nome: 'Desodorante e perfume', categoria: 'Higiene', empacotado: false },
  { id: 11, nome: 'Shampoo / sabonete / protetor solar', categoria: 'Higiene', empacotado: false },
  { id: 12, nome: 'Carregador de celular e powerbank', categoria: 'Eletrônicos', empacotado: false },
  { id: 13, nome: 'Fones de ouvido / adaptador de tomada', categoria: 'Eletrônicos', empacotado: false },
  { id: 14, nome: 'Remédios de uso contínuo / dor', categoria: 'Saúde', empacotado: false },
];

export const DEFAULT_TRAVEL_CHECKLIST: TravelChecklistItem[] = [
  { id: 1, nome: 'Fechar registro do gás', categoria: 'Segurança', feito: false },
  { id: 2, nome: 'Fechar registro de água (se viagem longa)', categoria: 'Segurança', feito: false },
  { id: 3, nome: 'Trancar portas, portões e janelas', categoria: 'Segurança', feito: false },
  { id: 4, nome: 'Conferir câmeras e alarme', categoria: 'Segurança', feito: false },
  { id: 5, nome: 'Tirar TV, micro-ondas e carregadores da tomada', categoria: 'Energia', feito: false },
  { id: 6, nome: 'Apagar luzes internas (deixar externa se preferir)', categoria: 'Energia', feito: false },
  { id: 7, nome: 'Retirar todo o lixo da cozinha e banheiros', categoria: 'Casa', feito: false },
  { id: 8, nome: 'Verificar geladeira e descartar perecíveis', categoria: 'Casa', feito: false },
  { id: 9, nome: 'Regar plantas antes de sair', categoria: 'Casa', feito: false },
  { id: 10, nome: 'Avisar vizinho ou familiar de confiança', categoria: 'Apoio', feito: false },
  { id: 11, nome: 'Conferir chaves, documentos e carregadores na bolsa', categoria: 'Saída', feito: false },
];

export const PERMISSION_TAB_OPTIONS: { id: TabId; label: string; description: string }[] = [
  { id: 'automacao', label: 'Automação', description: 'Dispositivos e luzes' },
  { id: 'tv', label: 'TV / Séries', description: 'Filmes, séries e animes' },
  { id: 'compras', label: 'Compras', description: 'Lista de mercado' },
  { id: 'tarefas', label: 'Tarefas', description: 'Rotinas da casa' },
  { id: 'viagens', label: 'Viagens & Datas', description: 'Viagens, mala e aniversários' },
  { id: 'saude', label: 'Saúde', description: 'Treinos, peso e nutrição' },
  { id: 'contas', label: 'Contas da Casa', description: 'Vencimentos e pagamentos' },
  { id: 'senhas', label: 'Senhas da Casa', description: 'Wi-Fi e acessos' },
  { id: 'senhas-pessoais', label: 'Senhas Pessoais', description: 'Cofre pessoal' },
  { id: 'financeiro', label: 'Financeiro', description: 'Contas, cartões e fluxo' },
];

export function canAccessTab(
  user: { vip?: boolean; allowedTabs?: TabId[] } | null | undefined,
  tab: TabId
): boolean {
  if (tab === 'home') return true;
  if (!user) return true;
  if (user.vip) return true;
  if (tab === 'administrador') return false;
  if (!Array.isArray(user.allowedTabs)) return true;
  return user.allowedTabs.includes(tab);
}
