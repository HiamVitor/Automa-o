import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  fetchFinanceiroFromCloud,
  hasFinanceiroRecords,
  isFirestorePermissionError,
  saveFinanceiroToCloud,
  subscribeFinanceiroCloud,
} from '../services/firebase';
import type { AdminUser } from '../types';

interface FinanceiroTabProps {
  currentAdmin: AdminUser | null;
  refreshTrigger?: number;
  onSyncSuccess?: () => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

export const FinanceiroTab: React.FC<FinanceiroTabProps> = ({
  currentAdmin,
  refreshTrigger = 0,
  onSyncSuccess,
  onNotify,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const iframeReadyRef = useRef<boolean>(false);
  const pendingCloudStateRef = useRef<unknown | null>(null);
  const lastCloudJsonRef = useRef<string>('');
  const onSyncSuccessRef = useRef(onSyncSuccess);
  onSyncSuccessRef.current = onSyncSuccess;
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  const userKey = currentAdmin ? currentAdmin.login.trim().toLowerCase() : '';
  const userName = currentAdmin ? currentAdmin.nome.trim() : '';
  const userVip = currentAdmin?.vip ? '1' : '0';

  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [lastFinSyncAt, setLastFinSyncAt] = useState('');

  useEffect(() => {
    if (!userKey) return;
    iframeReadyRef.current = false;
    pendingCloudStateRef.current = null;
    lastCloudJsonRef.current = '';

    const formatNow = () =>
      new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

    const pushToIframe = (data: unknown, force = false) => {
      if (!data) return;
      if (!iframeReadyRef.current) {
        pendingCloudStateRef.current = data;
        return;
      }
      const serialized = JSON.stringify(data);
      if (!force && serialized === lastCloudJsonRef.current) return;
      lastCloudJsonRef.current = serialized;
      iframeRef.current?.contentWindow?.postMessage(
        {
          type: 'FLUXO_LOAD',
          userId: userKey,
          data,
        },
        window.location.origin
      );
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const payload = event.data as
        | { type?: string; userId?: string; data?: unknown }
        | undefined;
      if (!payload || payload.userId !== userKey) return;

      if (payload.type === 'FLUXO_READY') {
        iframeReadyRef.current = true;
        if (pendingCloudStateRef.current) {
          const queued = pendingCloudStateRef.current;
          pendingCloudStateRef.current = null;
          pushToIframe(queued, true);
        }

        fetchFinanceiroFromCloud(userKey)
          .then((cloudState) => {
            if (cloudState) {
              pushToIframe(cloudState, true);
              setLastFinSyncAt(formatNow());
              onSyncSuccessRef.current?.();
            } else if (hasFinanceiroRecords(payload.data)) {
              lastCloudJsonRef.current = JSON.stringify(payload.data);
              setCloudSyncing(true);
              saveFinanceiroToCloud(userKey, payload.data)
                .then(() => {
                  setLastFinSyncAt(formatNow());
                  onSyncSuccessRef.current?.();
                })
                .catch((err) => {
                  if (isFirestorePermissionError(err)) return;
                  console.error('Erro ao enviar financeiro inicial para a nuvem:', err);
                })
                .finally(() => setCloudSyncing(false));
            }
          })
          .catch(() => {
            // Keep local per-user storage if cloud fetch fails
          });
      } else if (payload.type === 'FLUXO_SAVE' && payload.data) {
        lastCloudJsonRef.current = JSON.stringify(payload.data);
        setCloudSyncing(true);
        saveFinanceiroToCloud(userKey, payload.data)
          .then(() => {
            setLastFinSyncAt(formatNow());
            onSyncSuccessRef.current?.();
          })
          .catch((err) => {
            if (isFirestorePermissionError(err)) {
              console.warn(
                'Financeiro salvo localmente (permissão negada no Firestore).'
              );
              return;
            }
            console.error('Erro ao sincronizar financeiro do utilizador:', err);
            onNotifyRef.current(
              'Não foi possível salvar os dados financeiros na nuvem.',
              'error'
            );
          })
          .finally(() => setCloudSyncing(false));
      }
    };

    window.addEventListener('message', handleMessage);
    let unsubscribeFn: (() => void) | null = null;
    unsubscribeFn = subscribeFinanceiroCloud(
      userKey,
      (cloudState) => {
        if (cloudState) {
          pushToIframe(cloudState);
          setLastFinSyncAt(formatNow());
          onSyncSuccessRef.current?.();
        }
      },
      (err) => {
        if (isFirestorePermissionError(err)) {
          if (unsubscribeFn) {
            unsubscribeFn();
            unsubscribeFn = null;
          }
          return;
        }
        console.error('Erro no listener do Financeiro:', err);
      }
    );

    return () => {
      window.removeEventListener('message', handleMessage);
      if (unsubscribeFn) {
        unsubscribeFn();
        unsubscribeFn = null;
      }
    };
  }, [userKey]);

  const handleManualSync = async (showToast = true) => {
    if (!userKey) return;
    setCloudSyncing(true);
    try {
      const cloudState = await fetchFinanceiroFromCloud(userKey);
      if (cloudState && iframeReadyRef.current) {
        lastCloudJsonRef.current = JSON.stringify(cloudState);
        iframeRef.current?.contentWindow?.postMessage(
          {
            type: 'FLUXO_LOAD',
            userId: userKey,
            data: cloudState,
          },
          window.location.origin
        );
      }
      setLastFinSyncAt(
        new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
      onSyncSuccessRef.current?.();
      if (showToast) {
        onNotify('Financeiro sincronizado com a nuvem!', 'success');
      }
    } catch {
      if (showToast) {
        onNotify('Erro ao atualizar dados financeiros da nuvem.', 'error');
      }
    } finally {
      setCloudSyncing(false);
    }
  };

  useEffect(() => {
    if (refreshTrigger > 0 && userKey) {
      void handleManualSync(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTrigger, userKey]);

  if (!currentAdmin) {
    return (
      <section
        id="tab-financeiro"
        className="h-full w-full flex items-center justify-center bg-slate-950 p-4 sm:p-6"
      >
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center max-w-sm">
          <p className="text-sm text-slate-300">
            Efetue login com o seu utilizador e senha para aceder ao seu painel financeiro.
          </p>
        </div>
      </section>
    );
  }

  const iframeSrc = `${import.meta.env.BASE_URL}assets/aistudio/ABRIR_DIRETO_34659a41.html?userId=${encodeURIComponent(
    userKey
  )}&userName=${encodeURIComponent(userName)}&userVip=${userVip}`;

  return (
    <section id="tab-financeiro" className="h-full w-full flex flex-col bg-slate-950">
      <div className="shrink-0 bg-slate-900/95 border-b border-slate-800 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <p className="text-xs font-semibold text-slate-300 truncate">
          Financeiro — <span className="text-white">{userName}</span>
        </p>

        <button
          type="button"
          disabled={cloudSyncing}
          onClick={() => void handleManualSync(true)}
          title={
            lastFinSyncAt
              ? `Última sincronização na nuvem: ${lastFinSyncAt}`
              : 'Sincronizar dados financeiros com outros dispositivos'
          }
          className="bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-sky-400 border border-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
          <span>
            {cloudSyncing
              ? 'Sincronizando...'
              : lastFinSyncAt
                ? `Sincronizado (${lastFinSyncAt})`
                : 'Sincronizar Nuvem'}
          </span>
        </button>
      </div>

      <iframe
        key={userKey}
        ref={iframeRef}
        src={iframeSrc}
        title={`Financeiro — ${userName}`}
        className="w-full h-full flex-1 border-0 bg-slate-950"
        allow="clipboard-read; clipboard-write"
      />
    </section>
  );
};
