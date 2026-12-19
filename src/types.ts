export type TabId =
  | 'home'
  | 'automacao'
  | 'tv'
  | 'compras'
  | 'tarefas'
  | 'saude'
  | 'contas'
  | 'senhas'
  | 'senhas-pessoais'
  | 'financeiro'
  | 'whatsapp'
  | 'administrador';

export type TvSubPage = 'main' | 'filmes' | 'series' | 'animes' | 'detalhes';
export type MediaCategory = 'filmes' | 'series' | 'animes';
export type MediaType = 'Filme' | 'Série' | 'Anime';
export type MediaSource = 'tmdb' | 'cinemeta' | 'anilist' | 'kitsu' | 'tvmaze' | 'manual';

export interface Episode {
  nome: string;
  assistido: boolean;
  dataCheck: string;
}

export interface MediaItem {
  id: number;
  nome: string;
  tipo: MediaType;
  genero: string;
  resumo: string;
  lancamento: string;
  termino: string;
  temporadas: number;
  poster: string;
  temporadasDados: Record<string, Episode[]>;
  avaliacao: number;
  source?: MediaSource;
  externalId?: string;
  tituloOriginal?: string;
  banner?: string;
  notaExterna?: number;
  duracao?: string;
  diretor?: string;
  elenco?: string;
  ondeAssistir?: string[];
  trailerUrl?: string;
  adicionadoEm?: string;
}

export interface AccessAccount {
  id: number;
  nome: string;
  morada?: string;
  tipoConta: string;
  nomeSite?: string;
  portal?: string;
  login?: string;
  cpf?: string;
  matricula?: string;
  senha?: string;
  valorPadrao?: number;
  diaVencimento?: number;
  ultimoPagamentoMes?: string;
}

export interface PersonalCredential {
  id: number;
  userLogin: string;
  servico: string;
  url?: string;
  login: string;
  senha: string;
}

export interface AdminUser {
  id: number;
  nome: string;
  login: string;
  senha: string;
  vip: boolean;
}

export type DeviceCategory =
  | 'luzes'
  | 'tomadas'
  | 'cameras'
  | 'sensor_ir'
  | 'robo_aspirador'
  | 'controles'
  | 'outros';

export type DeviceIpProfile =
  | 'tasmota'
  | 'shelly'
  | 'esphome'
  | 'custom'
  | 'info_only';

export interface SmartDevice {
  id: string;
  nome: string;
  descricao: string;
  comodo?: string;
  categoria?: DeviceCategory;
  ipLocal?: string;
  ipProfile?: DeviceIpProfile;
  comandoLigar?: string;
  comandoDesligar?: string;
  webhookUrl?: string;
  scheduleTime?: string;
  ativo: boolean;
}

export type WhatsAppFrequency = 'once' | 'daily' | 'weekly' | 'monthly' | 'interval';

export interface WhatsAppSchedule {
  id: string;
  titulo: string;
  telefone: string;
  mensagem: string;
  frequencia: WhatsAppFrequency;
  intervaloDias?: number;
  horario: string; // HH:MM
  timezoneOffsetMinutes?: number;
  ativo: boolean;
  ultimoEnvioEm?: string;
  proximoEnvioEm?: string;
}

export interface WhatsAppLogEntry {
  id: string;
  enviadoEm: string;
  telefone: string;
  titulo?: string;
  mensagemPreview: string;
  status: 'success' | 'error';
  detalhe?: string;
}

export interface WhatsAppStatusResponse {
  state: 'disconnected' | 'connecting' | 'qr' | 'connected' | 'error';
  qrDataUrl: string | null;
  connectedPhone: string | null;
  connectedName: string | null;
  lastError: string | null;
  hasSavedSession: boolean;
  logs: WhatsAppLogEntry[];
  schedules: WhatsAppSchedule[];
}

export type ShoppingCategory =
  | 'mercado'
  | 'farmacia'
  | 'casa'
  | 'pet'
  | 'eletronicos'
  | 'outros';

export interface ShoppingItem {
  id: number;
  nome: string;
  categoria: ShoppingCategory;
  subcategoria?: string;
  quantidade: string;
  precoEstimado?: number;
  prioridade?: 'normal' | 'urgente';
  observacoes?: string;
  comprado: boolean;
  compradoEm?: string;
}

export type TaskCategory = 'diaria' | 'semanal_quinzenal' | 'mensal_sazonal';

export interface TaskItem {
  id: number;
  nome: string;
  categoria: TaskCategory;
  subcategoria?: string;
  frequencia?: string;
  responsavel?: string;
  prioridade?: 'normal' | 'urgente';
  observacoes?: string;
  concluida: boolean;
  concluidaEm?: string;
}

export type ExerciseGroup =
  | 'musculacao'
  | 'cardio'
  | 'mobilidade'
  | 'funcional'
  | 'core';

export interface HealthWeightEntry {
  id: number;
  data: string; // YYYY-MM-DD
  peso: number; // kg
  nota?: string;
}

export interface HealthLoadEntry {
  id: number;
  data: string; // YYYY-MM-DD
  cargaKg: number;
  cargaTexto: string; // ex: "30 kg"
  reps?: string; // ex: "3x12"
  nota?: string;
}

export interface HealthExercise {
  id: number;
  nome: string;
  grupo: ExerciseGroup;
  seriesReps: string; // ex: "3x12" ou "30 min"
  carga?: string; // ex: "20 kg" ou "Peso corporal"
  diasSemana: string[]; // ex: ['Seg', 'Qua', 'Sex']
  observacoes?: string;
  concluido: boolean;
  concluidoEm?: string;
  historicoCargas?: HealthLoadEntry[];
}

export interface HealthSport {
  id: number;
  esporte: string;
  diasSemana: string[]; // ex: ['Ter', 'Qui', 'Sáb']
  horario: string; // ex: "19:00"
  duracaoMin: number;
  local?: string;
  intensidade: 'leve' | 'moderada' | 'alta';
  observacoes?: string;
  ultimaPratica?: string;
}

export interface HealthSmartwatchLog {
  id: number;
  data: string; // YYYY-MM-DD
  relogioModelo?: string;
  batimentosMedio: number; // bpm
  batimentosRepouso?: number; // bpm
  passos: number;
  caloriasPerdidas: number; // kcal
  sonoMinutos: number; // total minutos de sono
  observacoes?: string;
}

export type MealType = 'cafe' | 'almoco' | 'jantar' | 'lanche';

export interface HealthMealEntry {
  id: number;
  horario: string; // HH:MM
  tipo: MealType;
  nome: string;
  calorias: number;
  proteinaG?: number;
}

export interface HealthDailyNutritionLog {
  data: string; // YYYY-MM-DD
  aguaMl: number;
  refeicoes: HealthMealEntry[];
}

export interface HealthBodyMeasurement {
  id: number;
  data: string; // YYYY-MM-DD
  pesoKg?: number;
  cinturaCm?: number;
  bracoCm?: number;
  pernaCm?: number;
  gorduraPct?: number;
  nota?: string;
}

export interface HealthData {
  pesoAtual: number; // kg
  pesoInicial: number; // kg (referência para % de progresso)
  pesoMeta: number; // kg
  alturaCm: number; // cm
  idade: number; // anos
  metaPassos: number;
  metaCalorias: number;
  metaSonoMinutos: number;
  metaAguaMl?: number;
  tamanhoCopoMl?: number;
  metaCaloriasIngeridas?: number;
  relogioNome?: string;
  pesoHistorico: HealthWeightEntry[];
  medidasHistorico?: HealthBodyMeasurement[];
  nutricaoHistorico?: HealthDailyNutritionLog[];
  exercicios: HealthExercise[];
  esportes: HealthSport[];
  smartwatchLogs: HealthSmartwatchLog[];
}

export interface ToastMessage {
  id: number;
  text: string;
  variant?: 'success' | 'error' | 'info';
}
