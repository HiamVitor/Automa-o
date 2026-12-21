import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Cake,
  CheckCircle2,
  ClipboardCheck,
  ShoppingCart,
  Wallet,
  X,
  AlertTriangle,
  Send,
} from 'lucide-react';
import {
  getNotificationPermissionState,
  requestNotificationPermission,
  showDeviceNotification,
  type BrowserNotificationState,
  type DeviceAlertItem,
} from '../utils/deviceNotifications';
import type { NotificationPrefs, TabId } from '../types';

interface AlertsModalProps {
  isOpen: boolean;
  prefs: NotificationPrefs;
  activeAlerts: DeviceAlertItem[];
  onSavePrefs: (next: NotificationPrefs) => void;
  onNavigateAlert: (tab: TabId, isProtected?: boolean) => void;
  onClose: () => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

export const AlertsModal: React.FC<AlertsModalProps> = ({
  isOpen,
  prefs,
  activeAlerts,
  onSavePrefs,
  onNavigateAlert,
  onClose,
  onNotify,
}) => {
  const [permState, setPermState] = useState<BrowserNotificationState>(() =>
    getNotificationPermissionState()
  );
  const [requesting, setRequesting] = useState(false);

  if (!isOpen) return null;

  const handleToggleMaster = async () => {
    if (prefs.enabled) {
      onSavePrefs({ ...prefs, enabled: false });
      onNotify('Notificações do aparelho desativadas.', 'info');
      return;
    }

    const current = getNotificationPermissionState();
    setPermState(current);

    if (current === 'unsupported') {
      onNotify('Este navegador não suporta notificações do sistema.', 'error');
      return;
    }

    if (current === 'denied') {
      onNotify(
        'As notificações estão bloqueadas no navegador. Libere nas configurações do site para ativar.',
        'error'
      );
      return;
    }

    setRequesting(true);
    try {
      const nextPerm = current === 'granted' ? 'granted' : await requestNotificationPermission();
      setPermState(nextPerm);
      if (nextPerm === 'granted') {
        onSavePrefs({ ...prefs, enabled: true });
        await showDeviceNotification(
          'Alertas ativados!',
          'Você receberá avisos de contas, aniversários e tarefas urgentes direto neste aparelho.',
          'automacao-casa-ativado'
        );
        onNotify('Alertas do aparelho ativados com sucesso!', 'success');
      } else {
        onNotify('Permissão de notificação não concedida.', 'info');
      }
    } finally {
      setRequesting(false);
    }
  };

  const handleSendTest = async () => {
    const current = getNotificationPermissionState();
    setPermState(current);
    if (current !== 'granted') {
      const nextPerm = await requestNotificationPermission();
      setPermState(nextPerm);
      if (nextPerm !== 'granted') {
        onNotify('Libere as notificações no navegador para enviar o teste.', 'error');
        return;
      }
    }
    const ok = await showDeviceNotification(
      'Teste · Automação Casa',
      'Tudo certo! Os alertas do próprio aparelho estão funcionando.',
      'automacao-casa-teste'
    );
    onNotify(
      ok
        ? 'Notificação de teste enviada para este aparelho!'
        : 'Não foi possível exibir a notificação neste navegador.',
      ok ? 'success' : 'error'
    );
  };

  const renderCategoryIcon = (category: DeviceAlertItem['category']) => {
    switch (category) {
      case 'conta':
        return <Wallet className="w-4 h-4 text-emerald-400 shrink-0" />;
      case 'data':
        return <Cake className="w-4 h-4 text-pink-400 shrink-0" />;
      case 'tarefa':
        return <ClipboardCheck className="w-4 h-4 text-cyan-400 shrink-0" />;
      case 'compra':
        return <ShoppingCart className="w-4 h-4 text-orange-400 shrink-0" />;
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5 my-auto">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 shrink-0">
              {prefs.enabled && permState === 'granted' ? (
                <BellRing className="w-5 h-5" />
              ) : (
                <Bell className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Alertas no Aparelho</h3>
              <p className="text-xs text-slate-400">
                Notificações diretas no celular ou computador (navegador / PWA)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 cursor-pointer"
            aria-label="Fechar alertas"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status + Ativação */}
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-bold text-white">
                {prefs.enabled && permState === 'granted'
                  ? 'Alertas ativados neste aparelho'
                  : 'Alertas desativados'}
              </p>
              <p className="text-[11px] text-slate-400">
                {permState === 'granted'
                  ? 'Permissão liberada no navegador.'
                  : permState === 'denied'
                    ? 'Permissão bloqueada nas configurações do navegador.'
                    : permState === 'unsupported'
                      ? 'Navegador sem suporte a notificações do sistema.'
                      : 'Clique para permitir notificações no celular ou PC.'}
              </p>
            </div>
            <button
              type="button"
              disabled={requesting || permState === 'unsupported'}
              onClick={() => void handleToggleMaster()}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50 ${
                prefs.enabled && permState === 'granted'
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                  : 'bg-amber-600 hover:bg-amber-500 text-white'
              }`}
            >
              {prefs.enabled && permState === 'granted' ? (
                <>
                  <BellOff className="w-3.5 h-3.5" />
                  <span>Desativar</span>
                </>
              ) : (
                <>
                  <BellRing className="w-3.5 h-3.5" />
                  <span>{requesting ? 'Ativando...' : 'Ativar alertas'}</span>
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleSendTest()}
            disabled={permState === 'unsupported' || permState === 'denied'}
            className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 border border-slate-800 text-xs font-semibold text-cyan-300 inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Enviar notificação de teste agora</span>
          </button>
        </div>

        {/* Categorias */}
        <div className="space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            O que você quer ser avisado
          </p>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer flex-1 min-w-[180px]">
              <input
                type="checkbox"
                checked={prefs.billsEnabled}
                onChange={(e) => onSavePrefs({ ...prefs, billsEnabled: e.target.checked })}
                className="w-4 h-4 accent-emerald-500 cursor-pointer"
              />
              <span className="font-semibold">Contas vencendo / atrasadas</span>
            </label>
            <select
              value={prefs.billsDaysBefore}
              onChange={(e) =>
                onSavePrefs({ ...prefs, billsDaysBefore: Number(e.target.value) })
              }
              disabled={!prefs.billsEnabled}
              className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-slate-200 disabled:opacity-50"
            >
              <option value={0}>No dia</option>
              <option value={1}>1 dia antes</option>
              <option value={3}>3 dias antes</option>
              <option value={5}>5 dias antes</option>
              <option value={7}>7 dias antes</option>
            </select>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer flex-1 min-w-[180px]">
              <input
                type="checkbox"
                checked={prefs.datesEnabled}
                onChange={(e) => onSavePrefs({ ...prefs, datesEnabled: e.target.checked })}
                className="w-4 h-4 accent-pink-500 cursor-pointer"
              />
              <span className="font-semibold">Aniversários e datas</span>
            </label>
            <select
              value={prefs.datesDaysBefore}
              onChange={(e) =>
                onSavePrefs({ ...prefs, datesDaysBefore: Number(e.target.value) })
              }
              disabled={!prefs.datesEnabled}
              className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-slate-200 disabled:opacity-50"
            >
              <option value={0}>No dia</option>
              <option value={1}>1 dia antes</option>
              <option value={3}>3 dias antes</option>
              <option value={7}>7 dias antes</option>
            </select>
          </div>

          <label className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.urgentTasksEnabled}
              onChange={(e) =>
                onSavePrefs({ ...prefs, urgentTasksEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-cyan-500 cursor-pointer"
            />
            <span className="font-semibold">Tarefas urgentes pendentes</span>
          </label>

          <label className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.urgentComprasEnabled}
              onChange={(e) =>
                onSavePrefs({ ...prefs, urgentComprasEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-orange-500 cursor-pointer"
            />
            <span className="font-semibold">Compras urgentes pendentes</span>
          </label>
        </div>

        {/* Lista de alertas ativos hoje */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Alertas ativos agora ({activeAlerts.length})
            </p>
          </div>

          {activeAlerts.length === 0 ? (
            <div className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-4 text-xs text-slate-400 flex items-center gap-2 justify-center">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Nenhum alerta pendente para os critérios selecionados.</span>
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {activeAlerts.map((alert) => (
                <button
                  key={alert.key}
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateAlert(alert.targetTab, alert.protected);
                  }}
                  className={`w-full text-left rounded-xl p-3 border flex items-start gap-2.5 transition cursor-pointer ${
                    alert.urgency === 'high'
                      ? 'bg-rose-950/25 border-rose-500/35 hover:border-rose-400/60'
                      : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {renderCategoryIcon(alert.category)}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white flex items-center gap-1.5">
                      {alert.urgency === 'high' && (
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      )}
                      <span className="truncate">{alert.title}</span>
                    </p>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{alert.body}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <p className="text-[10px] text-slate-500 leading-relaxed">
          Cada aviso é disparado no máximo uma vez por dia enquanto o app/PWA estiver aberto ou recarregado neste aparelho — sem depender de servidor externo.
        </p>
      </div>
    </div>
  );
};
