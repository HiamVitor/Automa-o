import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, onSnapshot, getDoc } from 'firebase/firestore';
import type {
  AccessAccount,
  AdminUser,
  HealthData,
  HouseNote,
  ImportantDateItem,
  MediaItem,
  NotificationPrefs,
  PackingItem,
  PersonalCredential,
  ShoppingItem,
  SmartDevice,
  TaskItem,
  TrashItem,
  TravelChecklistItem,
  TripItem,
  WeatherConfig,
} from '../types';

const firebaseConfig = {
  apiKey: 'AIzaSyBDyft_hnFxcdA4tBU5Uv1UkRNBr8r1JEY',
  authDomain: 'teste-a69c4.firebaseapp.com',
  projectId: 'teste-a69c4',
  storageBucket: 'teste-a69c4.firebasestorage.app',
  messagingSenderId: '62432958325',
  appId: '1:62432958325:web:35a836c8f9330ab7aee53c',
  measurementId: 'G-XZJ991DGXR',
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

export function isFirestorePermissionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: unknown; message?: unknown };
  if (e.code === 'permission-denied') return true;
  if (
    typeof e.message === 'string' &&
    e.message.toLowerCase().includes('missing or insufficient permissions')
  ) {
    return true;
  }
  return false;
}

export interface CloudPayload {
  mediaList?: MediaItem[];
  acessosList?: AccessAccount[];
  senhasPessoaisList?: PersonalCredential[];
  adminsList?: AdminUser[];
  devicesList?: SmartDevice[];
  comprasList?: ShoppingItem[];
  comprasListaPadrao?: ShoppingItem[];
  tarefasList?: TaskItem[];
  tarefasListaPadrao?: TaskItem[];
  saudeData?: HealthData;
  saudeByUser?: Record<string, HealthData>;
  notificationPrefs?: NotificationPrefs;
  houseNotes?: HouseNote[];
  weatherConfig?: WeatherConfig;
  tripsList?: TripItem[];
  packingTemplate?: PackingItem[];
  travelModeActive?: boolean;
  travelChecklist?: TravelChecklistItem[];
  importantDates?: ImportantDateItem[];
  trashItems?: TrashItem[];
  ultimaAtualizacao?: string;
}

export async function saveToCloud(payload: CloudPayload): Promise<void> {
  const docRef = doc(db, 'dados', 'principal');
  const cleanPayload = sanitizeForFirestore(payload);
  await setDoc(
    docRef,
    {
      ...cleanPayload,
      ultimaAtualizacao: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function fetchFromCloudOnce(): Promise<CloudPayload | null> {
  const docRef = doc(db, 'dados', 'principal');
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    return snap.data() as CloudPayload;
  }
  return null;
}

export function subscribeToCloud(
  onData: (data: CloudPayload | null) => void,
  onError: (err: unknown) => void
): () => void {
  const docRef = doc(db, 'dados', 'principal');
  return onSnapshot(
    docRef,
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as CloudPayload);
      } else {
        onData(null);
      }
    },
    (err) => {
      onError(err);
    }
  );
}

export function toFinanceiroDocKey(userLogin: string): string {
  const safe = userLogin.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  return `financeiro_${safe || 'default'}`;
}

function sanitizeForFirestore<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function hasFinanceiroRecords(state: unknown): boolean {
  if (!state || typeof state !== 'object') return false;
  const s = state as Record<string, unknown>;
  const keys = [
    'accounts',
    'cards',
    'movements',
    'purchases',
    'personDebts',
    'loans',
    'receivables',
    'recurringReceivables',
    'recurringExpenses',
    'logs',
  ];
  return keys.some((k) => Array.isArray(s[k]) && (s[k] as unknown[]).length > 0);
}

export async function saveFinanceiroToCloud(userLogin: string, state: unknown): Promise<void> {
  const key = toFinanceiroDocKey(userLogin);
  const now = new Date().toISOString();
  const cleanState = sanitizeForFirestore(state);
  const serializedSize = JSON.stringify(cleanState).length;

  const tasks: Promise<void>[] = [
    setDoc(
      doc(db, 'dados', key),
      {
        userLogin: userLogin.trim().toLowerCase(),
        state: cleanState,
        ultimaAtualizacao: now,
      },
      { merge: true }
    ),
  ];

  // Mirror into dados/principal (same doc as all other tabs) so every device's
  // main cloud listener receives real-time updates & updates the sync clock.
  if (serializedSize < 500_000) {
    tasks.push(
      setDoc(
        doc(db, 'dados', 'principal'),
        {
          [key]: cleanState,
          [`${key}_updatedAt`]: now,
          ultimaAtualizacao: now,
        },
        { merge: true }
      )
    );
  }

  const results = await Promise.allSettled(tasks);
  if (results.every((r) => r.status === 'rejected')) {
    const firstErr = results[0].status === 'rejected' ? results[0].reason : null;
    throw firstErr instanceof Error ? firstErr : new Error('Falha ao salvar financeiro na nuvem.');
  }
}

function parseTsMs(iso: unknown): number {
  if (typeof iso !== 'string' || !iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

export async function fetchFinanceiroFromCloud(userLogin: string): Promise<unknown | null> {
  const key = toFinanceiroDocKey(userLogin);
  const [subRes, principalRes] = await Promise.allSettled([
    getDoc(doc(db, 'dados', key)),
    getDoc(doc(db, 'dados', 'principal')),
  ]);

  let subState: unknown | null = null;
  let subTs = 0;
  if (subRes.status === 'fulfilled' && subRes.value.exists()) {
    const data = subRes.value.data();
    if (data && data.state) {
      subState = data.state;
      subTs = parseTsMs(data.ultimaAtualizacao);
    }
  }

  let principalState: unknown | null = null;
  let principalTs = 0;
  if (principalRes.status === 'fulfilled' && principalRes.value.exists()) {
    const data = principalRes.value.data();
    if (data && data[key]) {
      principalState = data[key];
      principalTs = parseTsMs(data[`${key}_updatedAt`] ?? data.ultimaAtualizacao);
    }
  }

  if (subState && principalState) {
    return principalTs > subTs ? principalState : subState;
  }
  return subState ?? principalState ?? null;
}

export function subscribeFinanceiroCloud(
  userLogin: string,
  onData: (state: unknown | null, updatedAt?: string) => void,
  onError?: (err: unknown) => void
): () => void {
  const key = toFinanceiroDocKey(userLogin);
  let latestTsMs = 0;

  const emitIfFresh = (state: unknown, updatedAtIso: unknown) => {
    if (!state) return;
    const tsMs = parseTsMs(updatedAtIso);
    if (tsMs > 0 && latestTsMs > 0 && tsMs < latestTsMs) {
      return;
    }
    if (tsMs > latestTsMs) {
      latestTsMs = tsMs;
    }
    onData(state, typeof updatedAtIso === 'string' ? updatedAtIso : undefined);
  };

  const subUnsub = onSnapshot(
    doc(db, 'dados', key),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data?.state) {
          emitIfFresh(data.state, data.ultimaAtualizacao);
        }
      }
    },
    (err) => {
      onError?.(err);
    }
  );

  const principalUnsub = onSnapshot(
    doc(db, 'dados', 'principal'),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data && data[key]) {
          emitIfFresh(data[key], data[`${key}_updatedAt`] ?? data.ultimaAtualizacao);
        }
      }
    },
    (err) => {
      onError?.(err);
    }
  );

  return () => {
    subUnsub();
    principalUnsub();
  };
}


