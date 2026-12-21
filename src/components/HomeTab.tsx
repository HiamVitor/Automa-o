import React, { useMemo, useState } from 'react';
import {
  Sliders,
  Tv,
  Wallet,
  ShieldCheck,
  Key,
  CircleDollarSign,
  UserCog,
  CheckCircle2,
  Search,
  X,
  AlertTriangle,
  CalendarClock,
  Lock,
  Power,
  ShoppingCart,
  ClipboardCheck,
  HeartPulse,
  Plane,
  CalendarHeart,
  ShieldCheck as ShieldCheckIcon,
  Cake,
  Sparkles,
  Bell,
  BellRing,
} from 'lucide-react';
import { HomeWeatherWidget } from './HomeWeatherWidget';
import { HomeNotesWidget } from './HomeNotesWidget';
import { getDaysUntilDate, type ViagensSubTab } from './ViagensTab';
import { canAccessTab } from '../data/defaultTravelData';
import type {
  AccessAccount,
  AdminUser,
  HealthData,
  HouseNote,
  ImportantDateItem,
  MediaItem,
  PersonalCredential,
  ShoppingItem,
  SmartDevice,
  TabId,
  TaskItem,
  TravelChecklistItem,
  WeatherConfig,
} from '../types';

interface HomeTabProps {
  devices: SmartDevice[];
  mediaList: MediaItem[];
  acessosList: AccessAccount[];
  senhasPessoaisList: PersonalCredential[];
  comprasList: ShoppingItem[];
  tarefasList: TaskItem[];
  saudeData: HealthData;
  currentAdmin: AdminUser | null;
  houseNotes: HouseNote[];
  weatherConfig: WeatherConfig | null;
  importantDates: ImportantDateItem[];
  travelModeActive: boolean;
  travelChecklist: TravelChecklistItem[];
  onSaveHouseNotes: (next: HouseNote[]) => void;
  onSaveWeatherConfig: (next: WeatherConfig) => void;
  onOpenViagensSubTab: (subTab: ViagensSubTab) => void;
  onSelectTab: (tab: TabId) => void;
  onRequestProtectedTab: (tab: TabId) => void;
  onToggleDevice: (id: string) => void;
  onToggleCompra: (id: number) => void;
  onToggleTarefa: (id: number) => void;
  onPayBill: (acc: AccessAccount) => void;
  onOpenMedia: (item: MediaItem) => void;
  onOpenDevice: (dev: SmartDevice) => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
  alertCount: number;
  alertsEnabled: boolean;
  onOpenAlerts: () => void;
}

interface DueBillItem {
  account: AccessAccount;
  dueDateStr: string;
  diffDays: number;
  refMonth: string;
}

function computeDueBills(acessosList: AccessAccount[]): DueBillItem[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const curYear = today.getFullYear();
  const curMonthIdx = today.getMonth();
  const curMonthStr = `${curYear}-${String(curMonthIdx + 1).padStart(2, '0')}`;

  const nextMonthDate = new Date(curYear, curMonthIdx + 1, 1);
  const nextYear = nextMonthDate.getFullYear();
  const nextMonthIdx = nextMonthDate.getMonth();
  const nextMonthStr = `${nextYear}-${String(nextMonthIdx + 1).padStart(2, '0')}`;

  const items: DueBillItem[] = [];

  for (const acc of acessosList) {
    if (!acc.diaVencimento || acc.diaVencimento < 1 || acc.diaVencimento > 31) continue;

    // Verificar vencimento no mês atual
    const daysInCur = new Date(curYear, curMonthIdx + 1, 0).getDate();
    const clampedCur = Math.min(daysInCur, acc.diaVencimento);
    const dueCur = new Date(curYear, curMonthIdx, clampedCur);
    const diffCur = Math.round((dueCur.getTime() - today.getTime()) / 86_400_000);

    if (acc.ultimoPagamentoMes !== curMonthStr && diffCur <= 5) {
      items.push({
        account: acc,
        dueDateStr: `${String(clampedCur).padStart(2, '0')}/${String(curMonthIdx + 1).padStart(2, '0')}`,
        diffDays: diffCur,
        refMonth: curMonthStr,
      });
      continue;
    }

    // Se faltam <= 5 dias para o início do próximo mês, verificar vencimento no próximo mês
    const daysInNext = new Date(nextYear, nextMonthIdx + 1, 0).getDate();
    const clampedNext = Math.min(daysInNext, acc.diaVencimento);
    const dueNext = new Date(nextYear, nextMonthIdx, clampedNext);
    const diffNext = Math.round((dueNext.getTime() - today.getTime()) / 86_400_000);

    if (acc.ultimoPagamentoMes !== nextMonthStr && diffNext >= 0 && diffNext <= 5) {
      items.push({
        account: acc,
        dueDateStr: `${String(clampedNext).padStart(2, '0')}/${String(nextMonthIdx + 1).padStart(2, '0')}`,
        diffDays: diffNext,
        refMonth: nextMonthStr,
      });
    }
  }

  return items.sort((a, b) => a.diffDays - b.diffDays);
}

export const HomeTab: React.FC<HomeTabProps> = ({
  devices,
  mediaList,
  acessosList,
  senhasPessoaisList,
  comprasList,
  tarefasList,
  saudeData,
  currentAdmin,
  houseNotes,
  weatherConfig,
  importantDates,
  travelModeActive,
  travelChecklist,
  onSaveHouseNotes,
  onSaveWeatherConfig,
  onOpenViagensSubTab,
  onSelectTab,
  onRequestProtectedTab,
  onToggleDevice,
  onToggleCompra,
  onToggleTarefa,
  onPayBill,
  onOpenMedia,
  onOpenDevice,
  onNotify,
  alertCount,
  alertsEnabled,
  onOpenAlerts,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const upcomingDates = useMemo(() => {
    return importantDates
      .map((item) => ({
        item,
        ...getDaysUntilDate(item.data, item.recorrenteAnual),
      }))
      .filter((entry) => entry.days >= 0 && entry.days <= 30)
      .sort((a, b) => a.days - b.days)
      .slice(0, 4);
  }, [importantDates]);

  const travelDoneCount = travelChecklist.filter((c) => c.feito).length;

  const dueBills = useMemo(() => computeDueBills(acessosList), [acessosList]);
  const hasAnyDueConfigured = useMemo(
    () => acessosList.some((a) => Boolean(a.diaVencimento)),
    [acessosList]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;

    const matchedDevices = devices.filter(
      (d) =>
        d.nome.toLowerCase().includes(q) ||
        d.descricao.toLowerCase().includes(q) ||
        (d.comodo || '').toLowerCase().includes(q)
    );
    const matchedMedia = mediaList.filter(
      (m) =>
        m.nome.toLowerCase().includes(q) ||
        m.genero.toLowerCase().includes(q) ||
        m.tipo.toLowerCase().includes(q)
    );
    const matchedAcessos = acessosList.filter(
      (a) =>
        a.nome.toLowerCase().includes(q) ||
        a.tipoConta.toLowerCase().includes(q) ||
        (a.morada || '').toLowerCase().includes(q) ||
        (a.nomeSite || '').toLowerCase().includes(q) ||
        (a.login || '').toLowerCase().includes(q)
    );
    const adminLoginNorm = currentAdmin?.login?.trim().toLowerCase() || '';
    const matchedPersonal = senhasPessoaisList.filter(
      (s) =>
        (!adminLoginNorm || s.userLogin.trim().toLowerCase() === adminLoginNorm) &&
        (s.servico.toLowerCase().includes(q) ||
          s.login.toLowerCase().includes(q) ||
          (s.url || '').toLowerCase().includes(q))
    );

    const matchedCompras = comprasList.filter(
      (c) =>
        c.nome.toLowerCase().includes(q) ||
        c.categoria.toLowerCase().includes(q) ||
        (c.subcategoria || '').toLowerCase().includes(q) ||
        (c.observacoes || '').toLowerCase().includes(q)
    );

    const matchedTarefas = tarefasList.filter(
      (t) =>
        t.nome.toLowerCase().includes(q) ||
        t.categoria.toLowerCase().includes(q) ||
        (t.subcategoria || '').toLowerCase().includes(q) ||
        (t.frequencia || '').toLowerCase().includes(q) ||
        (t.responsavel || '').toLowerCase().includes(q) ||
        (t.observacoes || '').toLowerCase().includes(q)
    );

    const matchedExercicios = saudeData.exercicios.filter(
      (ex) =>
        ex.nome.toLowerCase().includes(q) ||
        ex.grupo.toLowerCase().includes(q) ||
        ex.seriesReps.toLowerCase().includes(q) ||
        (ex.observacoes || '').toLowerCase().includes(q)
    );

    const matchedEsportes = saudeData.esportes.filter(
      (sp) =>
        sp.esporte.toLowerCase().includes(q) ||
        (sp.local || '').toLowerCase().includes(q) ||
        sp.diasSemana.some((d) => d.toLowerCase().includes(q))
    );

    const total =
      matchedDevices.length +
      matchedMedia.length +
      matchedAcessos.length +
      matchedPersonal.length +
      matchedCompras.length +
      matchedTarefas.length +
      matchedExercicios.length +
      matchedEsportes.length;

    return {
      total,
      matchedDevices,
      matchedMedia,
      matchedAcessos,
      matchedPersonal,
      matchedCompras,
      matchedTarefas,
      matchedExercicios,
      matchedEsportes,
    };
  }, [
    searchQuery,
    devices,
    mediaList,
    acessosList,
    senhasPessoaisList,
    comprasList,
    tarefasList,
    saudeData,
    currentAdmin,
  ]);

  const allCards: {
    id: TabId;
    title: string;
    description: string;
    icon: React.ReactNode;
    accentBox: string;
    hoverBorder: string;
    protected?: boolean;
  }[] = [
    {
      id: 'automacao',
      title: 'Automação',
      description: 'Controlo de luzes, tomadas, ar condicionado e portão.',
      icon: <Sliders className="w-6 h-6" />,
      accentBox: 'bg-blue-500/10 border-blue-500/20 text-blue-400',
      hoverBorder: 'hover:border-blue-500/50',
    },
    {
      id: 'tv',
      title: 'TV / Séries',
      description: 'Gerencie streamings, lista de filmes e episódios favoritos.',
      icon: <Tv className="w-6 h-6" />,
      accentBox: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
      hoverBorder: 'hover:border-indigo-500/50',
    },
    {
      id: 'compras',
      title: 'Compras',
      description: 'Lista de compras da casa, supermercado, farmácia e pendências.',
      icon: <ShoppingCart className="w-6 h-6" />,
      accentBox: 'bg-orange-500/10 border-orange-500/20 text-orange-400',
      hoverBorder: 'hover:border-orange-500/50',
    },
    {
      id: 'tarefas',
      title: 'Tarefas',
      description: 'Rotinas diárias, semanais, quinzenais e manutenções da casa.',
      icon: <ClipboardCheck className="w-6 h-6" />,
      accentBox: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400',
      hoverBorder: 'hover:border-cyan-500/50',
    },
    {
      id: 'viagens',
      title: 'Viagens & Datas',
      description: 'Planejador de viagens, checklist de mala, Modo Viagem e aniversários.',
      icon: <Plane className="w-6 h-6" />,
      accentBox: 'bg-teal-500/10 border-teal-500/20 text-teal-400',
      hoverBorder: 'hover:border-teal-500/50',
    },
    {
      id: 'saude',
      title: 'Saúde',
      description: 'Peso, medidas, hidratação, alimentação, treinos e smartwatch.',
      icon: <HeartPulse className="w-6 h-6" />,
      accentBox: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
      hoverBorder: 'hover:border-rose-500/50',
      protected: true,
    },
    {
      id: 'contas',
      title: 'Contas da Casa',
      description: 'Acompanhe vencimentos de água, luz, internet e rendas.',
      icon: <Wallet className="w-6 h-6" />,
      accentBox: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
      hoverBorder: 'hover:border-emerald-500/50',
      protected: true,
    },
    {
      id: 'senhas',
      title: 'Senhas da Casa',
      description: 'Gerencie chaves Wi-Fi, fechaduras e acessos de streaming.',
      icon: <ShieldCheck className="w-6 h-6" />,
      accentBox: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
      hoverBorder: 'hover:border-amber-500/50',
      protected: true,
    },
    {
      id: 'senhas-pessoais',
      title: 'Senhas Pessoais',
      description: 'Consulte e gerencie as suas credenciais e cofres pessoais.',
      icon: <Key className="w-6 h-6" />,
      accentBox: 'bg-purple-500/10 border-purple-500/20 text-purple-400',
      hoverBorder: 'hover:border-purple-500/50',
      protected: true,
    },
    {
      id: 'financeiro',
      title: 'Financeiro',
      description: 'Controle financeiro completo de contas, cartões, empréstimos e fluxo mensal.',
      icon: <CircleDollarSign className="w-6 h-6" />,
      accentBox: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
      hoverBorder: 'hover:border-emerald-500/50',
      protected: true,
    },
    {
      id: 'administrador',
      title: 'Administrador',
      description: 'Gestão de moradores, permissões, backup e Lixeira.',
      icon: <UserCog className="w-6 h-6" />,
      accentBox: 'bg-blue-500/10 border-blue-500/20 text-blue-400',
      hoverBorder: 'hover:border-blue-400/50',
      protected: true,
    },
  ];
  const cards = allCards.filter((card) => canAccessTab(currentAdmin, card.id));

  return (
    <section className="space-y-5 sm:space-y-6">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-900/60 border border-slate-800/60 p-4 sm:p-6 rounded-2xl backdrop-blur-md shadow-xl">
        <div>
          <span className="text-xs uppercase tracking-widest text-blue-400 font-bold">
            Painel Geral
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Bem-vindo ao Sistema
          </h2>
        </div>
        <div className="flex flex-col items-stretch md:items-end gap-2 w-full md:w-auto">
          <div className="flex flex-wrap items-center gap-2 self-start md:self-end max-w-full">
            <button
              type="button"
              onClick={onOpenAlerts}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition cursor-pointer ${
                alertCount > 0
                  ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/40 text-amber-200'
                  : 'bg-slate-800/70 hover:bg-slate-700/80 border-slate-700/60 text-slate-200'
              }`}
              title="Configurar e ver Alertas no Aparelho"
            >
              {alertsEnabled ? (
                <BellRing className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <Bell className="w-4 h-4 text-slate-300 shrink-0" />
              )}
              <span>Alertas</span>
              {alertCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                  {alertCount > 9 ? '9+' : alertCount}
                </span>
              )}
            </button>
            <div className="flex items-center space-x-2.5 bg-slate-800/60 px-3.5 py-2 rounded-xl border border-slate-700/50 max-w-full">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs sm:text-sm font-medium text-slate-300 truncate">
                Residência Principal Configurada
              </span>
            </div>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Busca rápida global..."
              aria-label="Busca rápida global"
              className="w-full bg-slate-950/90 border border-slate-800 rounded-xl pl-8 pr-8 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* RESULTADOS DA BUSCA RÁPIDA GLOBAL */}
      {searchResults && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-lg">
          {searchResults.total === 0 ? (
            <p className="text-xs text-slate-400 px-1">
              Nenhum resultado encontrado para "{searchQuery}".
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {searchResults.matchedDevices.map((dev) => (
                <div
                  key={`dev-${dev.id}`}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-400">
                        Automação
                      </span>
                      {dev.comodo && (
                        <span className="text-[11px] text-slate-500 truncate">{dev.comodo}</span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-white truncate mt-1">{dev.nome}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => onToggleDevice(dev.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                        dev.ativo
                          ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/30'
                          : 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{dev.ativo ? 'Ligado' : 'Desligado'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDevice(dev)}
                      className="px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-300 text-xs font-semibold cursor-pointer"
                    >
                      Abrir
                    </button>
                  </div>
                </div>
              ))}

              {searchResults.matchedMedia.map((med) => (
                <div
                  key={`med-${med.id}`}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-400">
                        {med.tipo}
                      </span>
                      {med.genero && (
                        <span className="text-[11px] text-slate-500 truncate">{med.genero}</span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-white truncate mt-1">{med.nome}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenMedia(med)}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-indigo-300 text-xs font-semibold shrink-0 self-end sm:self-center cursor-pointer"
                  >
                    Abrir
                  </button>
                </div>
              ))}

              {searchResults.matchedAcessos.map((acc) => (
                <div
                  key={`acc-${acc.id}`}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                        Conta / Acesso
                      </span>
                      <Lock className="w-3 h-3 text-slate-500" />
                    </div>
                    <p className="text-sm font-semibold text-white truncate mt-1">
                      {acc.tipoConta} · {acc.nome}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => onPayBill(acc)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold cursor-pointer"
                    >
                      Pagar
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestProtectedTab('contas')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      Ver
                    </button>
                  </div>
                </div>
              ))}

              {searchResults.matchedPersonal.map((cred) => (
                <div
                  key={`cred-${cred.id}`}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-400">
                        Senha Pessoal
                      </span>
                      <Lock className="w-3 h-3 text-slate-500" />
                    </div>
                    <p className="text-sm font-semibold text-white truncate mt-1">
                      {cred.servico}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRequestProtectedTab('senhas-pessoais')}
                    className="px-2.5 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/30 text-purple-300 text-xs font-semibold shrink-0 self-end sm:self-center cursor-pointer"
                  >
                    Desbloquear
                  </button>
                </div>
              ))}

              {searchResults.matchedCompras.map((item) => (
                <div
                  key={`compra-${item.id}`}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-400">
                        Compras
                      </span>
                      <span className="text-[11px] text-slate-500 truncate">
                        {item.subcategoria ? `${item.subcategoria} · ` : ''}
                        {item.quantidade}
                      </span>
                    </div>
                    <p
                      className={`text-sm font-semibold truncate mt-1 ${
                        item.comprado ? 'line-through text-slate-400' : 'text-white'
                      }`}
                    >
                      {item.nome}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => onToggleCompra(item.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                        item.comprado
                          ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/30'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      {item.comprado ? 'Comprado' : 'Marcar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTab('compras')}
                      className="px-2.5 py-1.5 rounded-lg bg-orange-600/20 hover:bg-orange-600/30 border border-orange-500/30 text-orange-300 text-xs font-semibold cursor-pointer"
                    >
                      Abrir
                    </button>
                  </div>
                </div>
              ))}

              {searchResults.matchedTarefas.map((tarefa) => (
                <div
                  key={`tarefa-${tarefa.id}`}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-400">
                        Tarefas
                      </span>
                      <span className="text-[11px] text-slate-500 truncate">
                        {tarefa.subcategoria || ''}
                        {tarefa.frequencia ? ` · ${tarefa.frequencia}` : ''}
                      </span>
                    </div>
                    <p
                      className={`text-sm font-semibold truncate mt-1 ${
                        tarefa.concluida ? 'line-through text-slate-400' : 'text-white'
                      }`}
                    >
                      {tarefa.nome}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => onToggleTarefa(tarefa.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                        tarefa.concluida
                          ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/30'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      {tarefa.concluida ? 'Concluída' : 'Marcar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTab('tarefas')}
                      className="px-2.5 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/30 text-cyan-300 text-xs font-semibold cursor-pointer"
                    >
                      Abrir
                    </button>
                  </div>
                </div>
              ))}

              {searchResults.matchedExercicios.map((ex) => (
                <div
                  key={`ex-${ex.id}`}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400">
                        Saúde · Exercício
                      </span>
                      <Lock className="w-3 h-3 text-slate-500" />
                      <span className="text-[11px] text-slate-500 truncate">
                        {ex.seriesReps}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-white truncate mt-1">{ex.nome}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRequestProtectedTab('saude')}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 text-xs font-semibold shrink-0 self-end sm:self-center cursor-pointer"
                  >
                    Desbloquear
                  </button>
                </div>
              ))}

              {searchResults.matchedEsportes.map((sp) => (
                <div
                  key={`sp-${sp.id}`}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400">
                        Saúde · Esporte
                      </span>
                      <Lock className="w-3 h-3 text-slate-500" />
                      <span className="text-[11px] text-slate-500 truncate">
                        {sp.diasSemana.join(', ')} · {sp.horario}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-white truncate mt-1">{sp.esporte}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRequestProtectedTab('saude')}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 text-xs font-semibold shrink-0 self-end sm:self-center cursor-pointer"
                  >
                    Desbloquear
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* BANNER MODO VIAGEM ATIVO */}
      {travelModeActive && (
        <div className="bg-amber-500/10 border border-amber-500/35 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 shrink-0">
              <ShieldCheckIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-amber-200">Modo Viagem Ativo</p>
              <p className="text-xs text-amber-200/80">
                Checklist de saída: {travelDoneCount} de {travelChecklist.length} itens conferidos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenViagensSubTab('modo-viagem')}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            Abrir checklist
          </button>
        </div>
      )}

      {/* PREVISÃO DO TEMPO + QUADRO DE RECADOS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <HomeWeatherWidget
          config={weatherConfig}
          onSaveConfig={onSaveWeatherConfig}
          onNotify={onNotify}
        />
        <HomeNotesWidget
          notes={houseNotes}
          currentAdmin={currentAdmin}
          onSaveNotes={onSaveHouseNotes}
          onNotify={onNotify}
        />
      </div>

      {/* PRÓXIMOS ANIVERSÁRIOS E DATAS */}
      {upcomingDates.length > 0 && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-pink-500/10 border border-pink-500/20 text-pink-400">
                <CalendarHeart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Próximos Aniversários e Datas
                </h3>
                <p className="text-xs text-slate-400">Eventos nos próximos 30 dias</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenViagensSubTab('datas')}
              className="text-xs font-semibold text-pink-400 hover:text-pink-300 cursor-pointer"
            >
              Ver todas →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {upcomingDates.map(({ item, days, nextDateStr }) => {
              const isToday = days === 0;
              const isSoon = days > 0 && days <= 7;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenViagensSubTab('datas')}
                  className={`text-left rounded-xl p-3 border transition cursor-pointer flex items-center justify-between gap-2 ${
                    isToday
                      ? 'bg-pink-950/40 border-pink-500/50'
                      : isSoon
                        ? 'bg-amber-950/20 border-amber-500/40'
                        : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {item.tipo === 'aniversario' ? (
                      <Cake className="w-4 h-4 text-pink-400 shrink-0" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{item.titulo}</p>
                      <p className="text-[11px] text-slate-400">{nextDateStr}</p>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                      isToday
                        ? 'bg-pink-600 text-white'
                        : isSoon
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {isToday ? 'Hoje!' : `${days}d`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5 xl:gap-6">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() =>
              card.protected ? onRequestProtectedTab(card.id) : onSelectTab(card.id)
            }
            className={`group text-left cursor-pointer bg-slate-900/80 border border-slate-800 ${card.hoverBorder} p-4 sm:p-6 rounded-2xl transition-all duration-200 hover:shadow-xl hover:-translate-y-1`}
          >
            <div className="flex items-start justify-between mb-3 sm:mb-4">
              <div
                className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center group-hover:scale-110 transition-transform ${card.accentBox}`}
              >
                {card.icon}
              </div>
              {card.protected && (
                <Lock className="w-4 h-4 text-slate-600" />
              )}
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white mb-1">{card.title}</h3>
            <p className="text-xs text-slate-400 leading-relaxed">{card.description}</p>
          </button>
        ))}
      </div>

      {/* PAINEL DE VENCIMENTOS (PRÓXIMOS 5 DIAS OU EM ATRASO) */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Painel de Vencimentos · Próximos 5 Dias e Atrasos
              </h3>
              <p className="text-xs text-slate-400">
                Contas da casa pendentes para pagamento imediato
              </p>
            </div>
          </div>
          {dueBills.length > 0 && (
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30">
              {dueBills.length} pendente{dueBills.length > 1 ? 's' : ''}
            </span>
          )}
        </div>

        {dueBills.length === 0 ? (
          <div className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-400 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {hasAnyDueConfigured
                ? 'Nenhuma conta vence nos próximos 5 dias ou está em atraso neste mês.'
                : 'Nenhuma conta com dia de vencimento configurado. Defina em Contas da Casa para receber alertas aqui.'}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {dueBills.map(({ account, dueDateStr, diffDays, refMonth }) => {
              const isOverdue = diffDays < 0;
              const isToday = diffDays === 0;
              const statusLabel = isOverdue
                ? `Em atraso (${Math.abs(diffDays)}d)`
                : isToday
                  ? 'Vence hoje'
                  : `Vence em ${diffDays}d`;

              return (
                <div
                  key={`${account.id}-${refMonth}`}
                  className={`bg-slate-950 border rounded-xl p-4 flex flex-col justify-between gap-3 ${
                    isOverdue
                      ? 'border-rose-500/40'
                      : isToday
                        ? 'border-amber-500/40'
                        : 'border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {account.tipoConta} · {account.nome}
                      </p>
                      <p className="text-xs text-slate-400 font-mono mt-0.5">
                        Vencimento: {dueDateStr}
                        {account.valorPadrao ? ` · R$ ${account.valorPadrao.toFixed(2)}` : ''}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold shrink-0 ${
                        isOverdue
                          ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          : isToday
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                      }`}
                    >
                      {isOverdue && <AlertTriangle className="w-3 h-3" />}
                      <span>{statusLabel}</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPayBill(account)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
                    >
                      <CircleDollarSign className="w-3.5 h-3.5" />
                      <span>Pagar no Financeiro</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
