import React, { useState } from 'react';
import {
  Home,
  Sliders,
  Tv,
  ShoppingCart,
  ClipboardCheck,
  HeartPulse,
  Wallet,
  ShieldCheck,
  Key,
  CircleDollarSign,
  Bell,
  BellRing,
  Plane,
  UserCog,
  ChevronsLeft,
  ChevronsRight,
  RefreshCw,
  House,
  Menu,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { canAccessTab } from '../data/defaultTravelData';
import type { AdminUser, TabId } from '../types';

interface SidebarProps {
  activeTab: TabId;
  currentAdmin: AdminUser | null;
  menuMinimizado: boolean;
  onToggleMinimizar: () => void;
  onSelectTab: (tab: TabId) => void;
  onRequestProtectedTab: (tab: TabId) => void;
  syncStatusLabel: string;
  lastSyncTime: string;
  onForceRefresh: () => void;
  isSyncing: boolean;
  alertCount: number;
  alertsEnabled: boolean;
  onOpenAlerts: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  currentAdmin,
  menuMinimizado,
  onToggleMinimizar,
  onSelectTab,
  onRequestProtectedTab,
  syncStatusLabel,
  lastSyncTime,
  onForceRefresh,
  isSyncing,
  alertCount,
  alertsEnabled,
  onOpenAlerts,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const allNavItems: {
    id: TabId;
    label: string;
    icon: React.ReactNode;
    accentBox: string;
    protected?: boolean;
  }[] = [
    {
      id: 'home',
      label: 'Tela Inicial',
      icon: <Home className="w-[18px] h-[18px] shrink-0" />,
      accentBox: 'bg-blue-500/10 border-blue-500/20 text-blue-400',
    },
    {
      id: 'automacao',
      label: 'Automação',
      icon: <Sliders className="w-[18px] h-[18px] shrink-0" />,
      accentBox: 'bg-blue-500/10 border-blue-500/20 text-blue-400',
    },
    {
      id: 'tv',
      label: 'TV / Séries',
      icon: <Tv className="w-[18px] h-[18px] shrink-0" />,
      accentBox: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
    },
    {
      id: 'compras',
      label: 'Compras',
      icon: <ShoppingCart className="w-[18px] h-[18px] shrink-0" />,
      accentBox: 'bg-orange-500/10 border-orange-500/20 text-orange-400',
    },
    {
      id: 'tarefas',
      label: 'Tarefas',
      icon: <ClipboardCheck className="w-[18px] h-[18px] shrink-0" />,
      accentBox: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400',
    },
    {
      id: 'viagens',
      label: 'Viagens & Datas',
      icon: <Plane className="w-[18px] h-[18px] shrink-0" />,
      accentBox: 'bg-teal-500/10 border-teal-500/20 text-teal-400',
    },
    {
      id: 'saude',
      label: 'Saúde',
      icon: <HeartPulse className="w-[18px] h-[18px] shrink-0" />,
      accentBox: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
      protected: true,
    },
    {
      id: 'contas',
      label: 'Contas da Casa',
      icon: <Wallet className="w-[18px] h-[18px] shrink-0" />,
      accentBox: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
      protected: true,
    },
    {
      id: 'senhas',
      label: 'Senhas da Casa',
      icon: <ShieldCheck className="w-[18px] h-[18px] shrink-0" />,
      accentBox: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
      protected: true,
    },
    {
      id: 'senhas-pessoais',
      label: 'Senhas Pessoais',
      icon: <Key className="w-[18px] h-[18px] shrink-0" />,
      accentBox: 'bg-purple-500/10 border-purple-500/20 text-purple-400',
      protected: true,
    },
    {
      id: 'financeiro',
      label: 'Financeiro',
      icon: <CircleDollarSign className="w-[18px] h-[18px] shrink-0" />,
      accentBox: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
      protected: true,
    },
    {
      id: 'administrador',
      label: 'Administrador',
      icon: <UserCog className="w-[18px] h-[18px] shrink-0" />,
      accentBox: 'bg-blue-500/10 border-blue-500/20 text-blue-400',
      protected: true,
    },
  ];
  const navItems = allNavItems.filter((item) => canAccessTab(currentAdmin, item.id));

  const handleNavClick = (item: (typeof navItems)[number]) => {
    setMobileOpen(false);
    if (item.protected) {
      onRequestProtectedTab(item.id);
    } else {
      onSelectTab(item.id);
    }
  };

  return (
    <>
      {/* Barra superior compacta para Mobile */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-30 h-14 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="p-2 rounded-xl bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
          aria-label="Abrir menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shrink-0">
            <House className="w-4 h-4" />
          </div>
          <span className="text-sm font-bold tracking-wide text-white truncate">
            AUTOMAÇÃO CASA
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenAlerts}
            className="relative p-2 rounded-xl bg-slate-800 text-amber-400 hover:bg-slate-700 cursor-pointer"
            title="Alertas no Aparelho"
            aria-label="Alertas no Aparelho"
          >
            {alertsEnabled ? (
              <BellRing className="w-4 h-4" />
            ) : (
              <Bell className="w-4 h-4 text-slate-300" />
            )}
            {alertCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                {alertCount > 9 ? '9+' : alertCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onForceRefresh}
            className="p-2 rounded-xl bg-slate-800 text-cyan-400 hover:bg-slate-700 cursor-pointer"
            title="Atualizar Dispositivos"
            aria-label="Atualizar Dispositivos"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Overlay Mobile */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`${
          menuMinimizado ? 'md:w-20' : 'md:w-60 lg:w-64 xl:w-72'
        } fixed md:static inset-y-0 left-0 w-[85vw] max-w-72 shrink-0 bg-slate-900/95 md:bg-slate-900/90 border-r border-slate-800/80 p-4 sm:p-5 flex flex-col justify-between select-none shadow-2xl z-50 md:z-20 overflow-hidden transition-all duration-300 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar px-1.5 sm:px-2.5">
          <div className="mb-6 md:mb-8 text-center relative">
            <button
              type="button"
              onClick={onToggleMinimizar}
              className="hidden md:inline-flex absolute -right-2 top-0 bg-slate-800 hover:bg-slate-700 text-cyan-400 p-2 rounded-full border border-slate-700 shadow-md transition cursor-pointer"
              title="Minimizar / Aumentar Menu"
              aria-label="Minimizar ou aumentar menu"
            >
              {menuMinimizado ? (
                <ChevronsRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronsLeft className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="md:hidden absolute right-0 top-0 bg-slate-800 text-slate-300 p-2 rounded-full border border-slate-700 cursor-pointer"
              aria-label="Fechar menu"
            >
              <X className="w-4 h-4" />
            </button>

            {!menuMinimizado && (
              <div className="pt-1">
                <div className="inline-flex p-3 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/20 mb-3">
                  <House className="w-6 h-6" />
                </div>
                <h1 className="text-xl font-bold tracking-wider text-white">AUTOMAÇÃO CASA</h1>
                <p className="text-xs text-blue-400 font-medium tracking-widest mt-1">
                  SISTEMA INTELIGENTE
                </p>
              </div>
            )}
            {menuMinimizado && <div className="h-8" />}
          </div>

          <nav className="space-y-2.5" aria-label="Menu de Navegação">
            {!menuMinimizado && (
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-2 mb-2">
                Menu de Navegação
              </p>
            )}
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item)}
                  title={menuMinimizado ? item.label : undefined}
                  className={`sidebar-tab w-full text-left py-2 ${
                    menuMinimizado ? 'md:px-0 md:justify-center px-3' : 'px-3'
                  } rounded-xl border flex items-center gap-3 font-semibold cursor-pointer ${
                    isActive
                      ? 'active border-slate-700/50 text-white shadow-md'
                      : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/40'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-transform ${
                      isActive
                        ? 'bg-white/15 border-white/25 text-white'
                        : item.accentBox
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span
                    className={`${
                      menuMinimizado ? 'md:hidden' : ''
                    } tracking-wide whitespace-nowrap shrink-0 text-sm`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-5 border-t border-slate-800/80 space-y-2.5">
          {!menuMinimizado && (
            <>
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-slate-500 truncate">Residência Principal</span>
                <span className="text-emerald-400 font-medium whitespace-nowrap shrink-0">
                  {syncStatusLabel}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                Última sync: {lastSyncTime}
              </div>
            </>
          )}
          <button
            type="button"
            onClick={onOpenAlerts}
            title="Alertas no Aparelho"
            className={`relative w-full text-xs font-semibold py-2.5 px-3 rounded-xl border transition flex items-center justify-center gap-2 cursor-pointer ${
              alertCount > 0
                ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/40 text-amber-200'
                : 'bg-slate-800/80 hover:bg-slate-700 border-slate-700/60 text-slate-200'
            }`}
          >
            {alertsEnabled ? (
              <BellRing className="w-3.5 h-3.5 shrink-0 text-amber-400" />
            ) : (
              <Bell className="w-3.5 h-3.5 shrink-0 text-slate-300" />
            )}
            {!menuMinimizado && (
              <span className="whitespace-nowrap shrink-0">Alertas</span>
            )}
            {alertCount > 0 && (
              <span
                className={`${
                  menuMinimizado ? 'absolute -top-1 -right-1' : 'ml-auto'
                } min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none`}
              >
                {alertCount > 9 ? '9+' : alertCount}
              </span>
            )}
          </button>
          <PWAInstallButton compact={menuMinimizado} />
          <button
            type="button"
            onClick={onForceRefresh}
            title="Atualizar Todos Dispositivos"
            className="w-full bg-slate-800 hover:bg-slate-700 text-cyan-400 hover:text-cyan-300 text-xs font-semibold py-2.5 px-3 rounded-xl border border-slate-700/60 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
            {!menuMinimizado && (
              <span className="whitespace-nowrap shrink-0">Atualizar Todos Dispositivos</span>
            )}
          </button>
        </div>
      </aside>
    </>
  );
};
