import { getDaysUntilDate } from '../components/ViagensTab';
import type {
  AccessAccount,
  ImportantDateItem,
  NotificationPrefs,
  ShoppingItem,
  TabId,
  TaskItem,
} from '../types';

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  enabled: false,
  billsEnabled: true,
  billsDaysBefore: 3,
  datesEnabled: true,
  datesDaysBefore: 3,
  urgentTasksEnabled: true,
  urgentComprasEnabled: false,
};

export interface DeviceAlertItem {
  key: string;
  category: 'conta' | 'data' | 'tarefa' | 'compra';
  title: string;
  body: string;
  urgency: 'high' | 'medium' | 'low';
  targetTab: TabId;
  protected?: boolean;
}

export type BrowserNotificationState = 'granted' | 'denied' | 'default' | 'unsupported';

const SENT_STORAGE_KEY = 'hiam_device_alerts_sent_v1';

export function getNotificationPermissionState(): BrowserNotificationState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<BrowserNotificationState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export async function showDeviceNotification(
  title: string,
  body: string,
  tag?: string
): Promise<boolean> {
  if (getNotificationPermissionState() !== 'granted') return false;
  const options: NotificationOptions = {
    body,
    tag: tag || `automacao-casa-${Date.now()}`,
    icon: `${import.meta.env.BASE_URL}pwa-192x192.png`,
    badge: `${import.meta.env.BASE_URL}pwa-192x192.png`,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // Fall back to standard Notification constructor
  }

  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

function getTodayIsoKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readSentTodaySet(): Set<string> {
  try {
    const raw = localStorage.getItem(SENT_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as { date?: string; keys?: string[] };
    if (parsed.date !== getTodayIsoKey() || !Array.isArray(parsed.keys)) {
      return new Set();
    }
    return new Set(parsed.keys);
  } catch {
    return new Set();
  }
}

function writeSentTodaySet(keys: Set<string>): void {
  try {
    localStorage.setItem(
      SENT_STORAGE_KEY,
      JSON.stringify({
        date: getTodayIsoKey(),
        keys: Array.from(keys).slice(0, 120),
      })
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function computeActiveAlerts(params: {
  acessosList: AccessAccount[];
  importantDates: ImportantDateItem[];
  tarefasList: TaskItem[];
  comprasList: ShoppingItem[];
  prefs: NotificationPrefs;
}): DeviceAlertItem[] {
  const { acessosList, importantDates, tarefasList, comprasList, prefs } = params;
  const alerts: DeviceAlertItem[] = [];

  if (prefs.billsEnabled) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const curYear = today.getFullYear();
    const curMonthIdx = today.getMonth();
    const curMonthStr = `${curYear}-${String(curMonthIdx + 1).padStart(2, '0')}`;
    const daysInCur = new Date(curYear, curMonthIdx + 1, 0).getDate();

    for (const acc of acessosList) {
      if (!acc.diaVencimento || acc.diaVencimento < 1 || acc.diaVencimento > 31) continue;
      if (acc.ultimoPagamentoMes === curMonthStr) continue;
      const clampedDay = Math.min(daysInCur, acc.diaVencimento);
      const dueDate = new Date(curYear, curMonthIdx, clampedDay);
      const diff = Math.round((dueDate.getTime() - today.getTime()) / 86_400_000);
      if (diff <= prefs.billsDaysBefore) {
        const valor = acc.valorPadrao ? ` (R$ ${acc.valorPadrao.toFixed(2)})` : '';
        alerts.push({
          key: `bill-${acc.id}-${curMonthStr}-${diff < 0 ? 'overdue' : diff}`,
          category: 'conta',
          title:
            diff < 0
              ? `Conta em atraso: ${acc.tipoConta}`
              : diff === 0
                ? `Conta vence hoje: ${acc.tipoConta}`
                : `Conta vence em ${diff}d: ${acc.tipoConta}`,
          body: `${acc.nome}${valor}`,
          urgency: diff <= 0 ? 'high' : 'medium',
          targetTab: 'contas',
          protected: true,
        });
      }
    }
  }

  if (prefs.datesEnabled) {
    for (const item of importantDates) {
      const { days, nextDateStr } = getDaysUntilDate(item.data, item.recorrenteAnual);
      if (days >= 0 && days <= prefs.datesDaysBefore) {
        const label =
          item.tipo === 'aniversario'
            ? 'Aniversário'
            : item.tipo === 'feriado'
              ? 'Feriado'
              : 'Evento';
        alerts.push({
          key: `date-${item.id}-${nextDateStr}-${days}`,
          category: 'data',
          title:
            days === 0
              ? `${label} hoje: ${item.titulo}`
              : `${label} em ${days}d: ${item.titulo}`,
          body: item.notas ? `${nextDateStr} · ${item.notas}` : `Data: ${nextDateStr}`,
          urgency: days === 0 ? 'high' : 'medium',
          targetTab: 'viagens',
        });
      }
    }
  }

  if (prefs.urgentTasksEnabled) {
    const urgentTasks = tarefasList.filter((t) => !t.concluida && t.prioridade === 'urgente');
    if (urgentTasks.length === 1) {
      alerts.push({
        key: `task-${urgentTasks[0].id}`,
        category: 'tarefa',
        title: `Tarefa urgente: ${urgentTasks[0].nome}`,
        body: urgentTasks[0].subcategoria || 'Pendente na aba Tarefas',
        urgency: 'high',
        targetTab: 'tarefas',
      });
    } else if (urgentTasks.length > 1) {
      alerts.push({
        key: `tasks-urgent-count-${urgentTasks.length}`,
        category: 'tarefa',
        title: `${urgentTasks.length} tarefas urgentes pendentes`,
        body: urgentTasks
          .slice(0, 3)
          .map((t) => t.nome)
          .join(', '),
        urgency: 'high',
        targetTab: 'tarefas',
      });
    }
  }

  if (prefs.urgentComprasEnabled) {
    const urgentCompras = comprasList.filter((c) => !c.comprado && c.prioridade === 'urgente');
    if (urgentCompras.length > 0) {
      alerts.push({
        key: `compras-urgent-count-${urgentCompras.length}`,
        category: 'compra',
        title:
          urgentCompras.length === 1
            ? `Compra urgente: ${urgentCompras[0].nome}`
            : `${urgentCompras.length} compras urgentes pendentes`,
        body: urgentCompras
          .slice(0, 3)
          .map((c) => c.nome)
          .join(', '),
        urgency: 'low',
        targetTab: 'compras',
      });
    }
  }

  const order = { high: 0, medium: 1, low: 2 };
  return alerts.sort((a, b) => order[a.urgency] - order[b.urgency]);
}

export async function dispatchPendingDeviceAlerts(
  alerts: DeviceAlertItem[],
  prefs: NotificationPrefs
): Promise<number> {
  if (!prefs.enabled || getNotificationPermissionState() !== 'granted' || alerts.length === 0) {
    return 0;
  }

  const sentToday = readSentTodaySet();
  const pending = alerts.filter((a) => !sentToday.has(a.key));
  if (pending.length === 0) return 0;

  let dispatched = 0;
  if (pending.length <= 3) {
    for (const item of pending) {
      const ok = await showDeviceNotification(item.title, item.body, item.key);
      if (ok) {
        sentToday.add(item.key);
        dispatched += 1;
      }
    }
  } else {
    const summaryTitle = `${pending.length} alertas da casa hoje`;
    const summaryBody = pending
      .slice(0, 3)
      .map((p) => p.title)
      .join(' · ');
    const ok = await showDeviceNotification(summaryTitle, summaryBody, 'automacao-casa-resumo');
    if (ok) {
      pending.forEach((p) => sentToday.add(p.key));
      dispatched = pending.length;
    }
  }

  writeSentTodaySet(sentToday);
  return dispatched;
}
