import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  fetchFinanceiroFromCloud,
  isFirestorePermissionError,
  saveFinanceiroToCloud,
} from '../services/firebase';
import type { AccessAccount, AdminUser } from '../types';

interface FinanceiroAccountLite {
  id: string;
  name: string;
  status?: string;
}

interface PayBillModalProps {
  target: AccessAccount | null;
  currentAdmin?: AdminUser | null;
  acessosList: AccessAccount[];
  onClose: () => void;
  onSaveAcessos: (next: AccessAccount[]) => void;
  onFinanceiroLaunched?: () => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

export const PayBillModal: React.FC<PayBillModalProps> = ({
  target,
  currentAdmin,
  acessosList,
  onClose,
  onSaveAcessos,
  onFinanceiroLaunched,
  onNotify,
}) => {
  const [payValue, setPayValue] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payAccountId, setPayAccountId] = useState('');
  const [finAccounts, setFinAccounts] = useState<FinanceiroAccountLite[]>([]);
  const [payingSaving, setPayingSaving] = useState(false);

  const currentMonthStr = new Date().toISOString().slice(0, 7);

  useEffect(() => {
    if (!target) return;
    setPayValue(target.valorPadrao ? String(target.valorPadrao) : '');
    setPayDate(new Date().toISOString().slice(0, 10));
  }, [target]);

  useEffect(() => {
    if (!target || !currentAdmin) return;
    const userKey = currentAdmin.login.trim().toLowerCase();
    const readLocalAccounts = () => {
      try {
        const raw = localStorage.getItem(`fluxopessoal_state_v1_${userKey}`);
        if (raw) {
          const parsed = JSON.parse(raw) as { accounts?: FinanceiroAccountLite[] };
          const active = (parsed.accounts || []).filter((a) => a.status !== 'arquivada');
          setFinAccounts(active);
          if (active[0]?.id) setPayAccountId(active[0].id);
        }
      } catch {
        // Ignore parse issues
      }
    };
    readLocalAccounts();
    fetchFinanceiroFromCloud(userKey)
      .then((cloud) => {
        if (cloud && typeof cloud === 'object') {
          const parsed = cloud as { accounts?: FinanceiroAccountLite[] };
          const active = (parsed.accounts || []).filter((a) => a.status !== 'arquivada');
          if (active.length > 0) {
            setFinAccounts(active);
            setPayAccountId((prev) => prev || active[0].id);
          }
        }
      })
      .catch(() => {
        // Fallback to local accounts
      });
  }, [target, currentAdmin]);

  if (!target) return null;

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAdmin) return;
    const numericVal = parseFloat(payValue);
    if (!Number.isFinite(numericVal) || numericVal <= 0) {
      onNotify('Informe um valor válido maior que zero.', 'error');
      return;
    }

    setPayingSaving(true);
    try {
      const userKey = currentAdmin.login.trim().toLowerCase();
      const cloudRaw = await fetchFinanceiroFromCloud(userKey).catch(() => null);
      let baseState: Record<string, unknown> | null =
        cloudRaw && typeof cloudRaw === 'object'
          ? (cloudRaw as Record<string, unknown>)
          : null;

      if (!baseState) {
        const localStr = localStorage.getItem(`fluxopessoal_state_v1_${userKey}`);
        if (localStr) {
          baseState = JSON.parse(localStr) as Record<string, unknown>;
        }
      }

      if (!baseState) {
        baseState = {
          accounts: [],
          cards: [],
          movements: [],
          purchases: [],
          personDebts: [],
          loans: [],
          receivables: [],
          recurringReceivables: [],
          recurringExpenses: [],
          logs: [],
          categories: [],
        };
      }

      const accountsArr = Array.isArray(baseState.accounts)
        ? (baseState.accounts as FinanceiroAccountLite[])
        : [];
      const chosenAcc =
        payAccountId ||
        accountsArr.find((a) => a.status !== 'arquivada')?.id ||
        '';
      if (!chosenAcc) {
        onNotify(
          'Cadastre primeiro uma conta bancária ativa na aba Financeiro para lançar o pagamento.',
          'error'
        );
        setPayingSaving(false);
        return;
      }

      const refMonth = payDate.slice(0, 7) || currentMonthStr;
      const newMov = {
        id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        accountId: chosenAcc,
        date: payDate,
        description: `${target.tipoConta} · ${target.nome}`,
        type: 'debito',
        value: numericVal,
        referenceMonth: refMonth,
        category: 'Habitação',
      };

      const prevMovements = Array.isArray(baseState.movements)
        ? baseState.movements
        : [];
      const prevLogs = Array.isArray(baseState.logs) ? baseState.logs : [];
      const nextFinState = {
        ...baseState,
        movements: [...prevMovements, newMov],
        logs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            action: 'create',
            entity: 'movement',
            entityId: newMov.id,
            detail: `Conta da Casa paga: "${newMov.description}" (R$ ${numericVal.toFixed(2)})`,
          },
          ...prevLogs,
        ],
      };

      const nowIso = new Date().toISOString();
      localStorage.setItem(
        `fluxopessoal_state_v1_${userKey}`,
        JSON.stringify(nextFinState)
      );
      localStorage.setItem(`fluxopessoal_last_saved_${userKey}`, nowIso);
      let syncedToCloud = true;
      try {
        await saveFinanceiroToCloud(userKey, nextFinState);
      } catch (cloudErr) {
        if (isFirestorePermissionError(cloudErr)) {
          syncedToCloud = false;
        } else {
          throw cloudErr;
        }
      }

      const updatedAcessos = acessosList.map((a) =>
        a.id === target.id
          ? {
              ...a,
              valorPadrao: a.valorPadrao || numericVal,
              ultimoPagamentoMes: refMonth,
            }
          : a
      );
      onSaveAcessos(updatedAcessos);
      onFinanceiroLaunched?.();
      onClose();
      onNotify(
        syncedToCloud
          ? 'Pagamento lançado no Financeiro e sincronizado na nuvem!'
          : 'Pagamento lançado localmente no Financeiro (sem permissão na nuvem).',
        syncedToCloud ? 'success' : 'info'
      );
    } catch {
      onNotify('Erro ao lançar pagamento no Financeiro.', 'error');
    } finally {
      setPayingSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5 my-auto">
        <div className="flex justify-between items-center border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-lg font-bold text-white">
              Pagar e Lançar no Financeiro
            </h3>
            <p className="text-xs text-slate-400">
              {target.tipoConta} · {target.nome}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handlePaySubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Valor Pago (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={payValue}
                onChange={(e) => setPayValue(e.target.value)}
                placeholder="0,00"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Data do Pagamento
              </label>
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Conta Bancária (Financeiro)
            </label>
            {finAccounts.length === 0 ? (
              <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
                Nenhuma conta ativa encontrada no Financeiro. Cadastre uma conta bancária na aba Financeiro primeiro.
              </p>
            ) : (
              <select
                value={payAccountId}
                onChange={(e) => setPayAccountId(e.target.value)}
                required
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-emerald-500"
              >
                {finAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={payingSaving || finAccounts.length === 0}
              className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs px-5 py-2.5 rounded-xl cursor-pointer"
            >
              {payingSaving ? 'Lançando...' : 'Confirmar Pagamento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
