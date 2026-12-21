import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { HomeTab } from './components/HomeTab';
import {
  AutomacaoTab,
  inferDeviceCategory,
  type AutomacaoNavigationTarget,
} from './components/AutomacaoTab';
import { TvTab, type TvNavigationTarget } from './components/TvTab';
import { ComprasTab } from './components/ComprasTab';
import { DEFAULT_COMPRAS_SUPERMERCADO } from './data/defaultCompras';
import { TarefasTab } from './components/TarefasTab';
import { DEFAULT_TAREFAS } from './data/defaultTarefas';
import { SaudeTab } from './components/SaudeTab';
import { createDefaultSaudeData } from './data/defaultSaude';
import { ContasSenhasTab } from './components/ContasSenhasTab';
import { SenhasPessoaisTab } from './components/SenhasPessoaisTab';
import { FinanceiroTab } from './components/FinanceiroTab';
import { ViagensTab, type ViagensSubTab } from './components/ViagensTab';
import { AlertsModal } from './components/AlertsModal';
import { AdministradorTab } from './components/AdministradorTab';
import { AuthModal } from './components/AuthModal';
import { PayBillModal } from './components/PayBillModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { DEFAULT_TRAVEL_CHECKLIST, canAccessTab } from './data/defaultTravelData';
import {
  fetchFromCloudOnce,
  isFirestorePermissionError,
  saveToCloud,
  subscribeToCloud,
  toFinanceiroDocKey,
} from './services/firebase';
import {
  hashAdminPassword,
  isHashedPassword,
  verifyAdminPassword,
} from './utils/crypto';
import { buildApiUrl } from './utils/api';
import { triggerLocalDeviceByIp } from './utils/localNetwork';
import {
  DEFAULT_NOTIFICATION_PREFS,
  computeActiveAlerts,
  dispatchPendingDeviceAlerts,
} from './utils/deviceNotifications';
import type {
  AccessAccount,
  AdminUser,
  HealthData,
  HouseNote,
  ImportantDateItem,
  MediaItem,
  NotificationPrefs,
  PersonalCredential,
  ShoppingItem,
  SmartDevice,
  TabId,
  TaskItem,
  ToastMessage,
  TrashEntityType,
  TrashItem,
  TravelChecklistItem,
  TripItem,
  WeatherConfig,
} from './types';

const DEFAULT_ACESSOS: AccessAccount[] = [
  {
    id: 1,
    nome: 'Casa Principal - 235',
    morada: 'Rua Dos Crisântemos - Morro Estevão',
    tipoConta: 'Energia / Luz',
    nomeSite: 'Portal Coopera',
    portal: 'https://portal.coopera.com.br/agenciavirtual3',
    login: 'utilizador@email.com',
    senha: 'Senha.235',
  },
  {
    id: 2,
    nome: 'Casa Principal - 235',
    morada: 'Rua Dos Crisântemos - Morro Estevão',
    tipoConta: 'Água / Saneamento',
    nomeSite: 'Casan',
    portal: 'https://e.casan.com.br/',
    cpf: '75442280968',
    matricula: '6706592',
    senha: 'Senha.235',
  },
];

const DEFAULT_ADMIN: AdminUser = {
  id: 1,
  nome: 'Administrador Principal',
  login: 'admin',
  senha: '123',
  vip: true,
};

const DEFAULT_DEVICES: SmartDevice[] = [
  {
    id: 'luz-sala',
    nome: 'Luz da Sala',
    descricao: 'Lâmpada Inteligente RGB',
    comodo: 'Sala',
    categoria: 'luzes',
    ativo: true,
  },
  {
    id: 'luz-quarto-hiam',
    nome: 'Luz Quarto Hiam',
    descricao: 'Iluminação Quarto Hiam',
    comodo: 'Quarto Hiam',
    categoria: 'luzes',
    ativo: false,
  },
  {
    id: 'luz-quarto-principal',
    nome: 'Luz Quarto Principal',
    descricao: 'Iluminação Quarto Principal',
    comodo: 'Quarto Principal',
    categoria: 'luzes',
    ativo: false,
  },
  {
    id: 'luz-quarto-visita',
    nome: 'Luz Quarto Visita',
    descricao: 'Iluminação Quarto Visita',
    comodo: 'Quarto Visita',
    categoria: 'luzes',
    ativo: false,
  },
  {
    id: 'luz-cozinha',
    nome: 'Luz Cozinha',
    descricao: 'Iluminação Cozinha',
    comodo: 'Cozinha',
    categoria: 'luzes',
    ativo: false,
  },
  {
    id: 'luz-varanda',
    nome: 'Luz Varanda',
    descricao: 'Iluminação Varanda',
    comodo: 'Varanda',
    categoria: 'luzes',
    ativo: false,
  },
];

const TEMPO_LIMITE_INATIVIDADE = 5 * 60 * 1000;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [menuMinimizado, setMenuMinimizado] = useState(false);

  const [mediaList, setMediaList] = useState<MediaItem[]>(() =>
    readStorage<MediaItem[]>('hiam_mediaList', [])
  );
  const [acessosList, setAcessosList] = useState<AccessAccount[]>(() =>
    readStorage<AccessAccount[]>('hiam_acessosList', DEFAULT_ACESSOS)
  );
  const [senhasPessoaisList, setSenhasPessoaisList] = useState<PersonalCredential[]>(() =>
    readStorage<PersonalCredential[]>('hiam_senhasPessoaisList', [])
  );
  const [adminsList, setAdminsList] = useState<AdminUser[]>(() => {
    const stored = readStorage<AdminUser[]>('hiam_adminsList', []);
    if (stored.length === 0) {
      const initial = [DEFAULT_ADMIN];
      localStorage.setItem('hiam_adminsList', JSON.stringify(initial));
      return initial;
    }
    return stored;
  });
  const [devices, setDevices] = useState<SmartDevice[]>(() => {
    const raw = localStorage.getItem('hiam_devicesList');
    if (!raw) return DEFAULT_DEVICES;
    const stored = readStorage<SmartDevice[]>('hiam_devicesList', DEFAULT_DEVICES);
    if (
      localStorage.getItem('hiam_devices_seeded_v2') !== '1' &&
      stored.length === 1 &&
      stored[0]?.id === 'luz-sala'
    ) {
      localStorage.setItem('hiam_devices_seeded_v2', '1');
      const merged = [stored[0], ...DEFAULT_DEVICES.slice(1)];
      localStorage.setItem('hiam_devicesList', JSON.stringify(merged));
      return merged;
    }
    if (stored.length > 1) {
      localStorage.setItem('hiam_devices_seeded_v2', '1');
    }
    return stored;
  });

  const [comprasList, setComprasList] = useState<ShoppingItem[]>(() => {
    const raw = localStorage.getItem('hiam_comprasList');
    if (!raw) return DEFAULT_COMPRAS_SUPERMERCADO;
    const stored = readStorage<ShoppingItem[]>('hiam_comprasList', []);
    if (localStorage.getItem('hiam_compras_seeded_v1') !== '1') {
      const existingNames = new Set(stored.map((i) => i.nome.trim().toLowerCase()));
      const missing = DEFAULT_COMPRAS_SUPERMERCADO.filter(
        (d) => !existingNames.has(d.nome.trim().toLowerCase())
      );
      localStorage.setItem('hiam_compras_seeded_v1', '1');
      if (missing.length > 0) {
        const merged = [...stored, ...missing];
        localStorage.setItem('hiam_comprasList', JSON.stringify(merged));
        return merged;
      }
    }
    return stored;
  });

  const [listaPadrao, setListaPadrao] = useState<ShoppingItem[]>(() => {
    const stored = readStorage<ShoppingItem[]>('hiam_comprasListaPadrao', []);
    return stored.length > 0 ? stored : DEFAULT_COMPRAS_SUPERMERCADO;
  });

  const [tarefasList, setTarefasList] = useState<TaskItem[]>(() => {
    const raw = localStorage.getItem('hiam_tarefasList');
    if (!raw) {
      localStorage.setItem('hiam_tarefas_seeded_v1', '1');
      localStorage.setItem('hiam_tarefasList', JSON.stringify(DEFAULT_TAREFAS));
      return DEFAULT_TAREFAS;
    }
    const stored = readStorage<TaskItem[]>('hiam_tarefasList', []);
    if (localStorage.getItem('hiam_tarefas_seeded_v1') !== '1') {
      const existingNames = new Set(stored.map((i) => i.nome.trim().toLowerCase()));
      const missing = DEFAULT_TAREFAS.filter(
        (d) => !existingNames.has(d.nome.trim().toLowerCase())
      );
      localStorage.setItem('hiam_tarefas_seeded_v1', '1');
      if (missing.length > 0) {
        const merged = [...stored, ...missing];
        localStorage.setItem('hiam_tarefasList', JSON.stringify(merged));
        return merged;
      }
    }
    return stored;
  });

  const [tarefasListaPadrao, setTarefasListaPadrao] = useState<TaskItem[]>(() => {
    const stored = readStorage<TaskItem[]>('hiam_tarefasListaPadrao', []);
    return stored.length > 0 ? stored : DEFAULT_TAREFAS;
  });

  const [saudeByUser, setSaudeByUser] = useState<Record<string, HealthData>>(() => {
    const storedMap = readStorage<Record<string, HealthData>>('hiam_saudeByUser', {});
    if (Object.keys(storedMap).length > 0) return storedMap;
    const legacy = readStorage<HealthData | null>('hiam_saudeData', null);
    if (legacy) {
      const migrated = { admin: legacy };
      localStorage.setItem('hiam_saudeByUser', JSON.stringify(migrated));
      return migrated;
    }
    const def = { admin: createDefaultSaudeData() };
    localStorage.setItem('hiam_saudeByUser', JSON.stringify(def));
    return def;
  });

  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPrefs>(() => {
    const stored = readStorage<Partial<NotificationPrefs> | null>(
      'hiam_notificationPrefs',
      null
    );
    return stored ? { ...DEFAULT_NOTIFICATION_PREFS, ...stored } : DEFAULT_NOTIFICATION_PREFS;
  });
  const [alertsModalOpen, setAlertsModalOpen] = useState(false);

  const [houseNotes, setHouseNotes] = useState<HouseNote[]>(() =>
    readStorage<HouseNote[]>('hiam_houseNotes', [])
  );

  const [weatherConfig, setWeatherConfig] = useState<WeatherConfig | null>(() =>
    readStorage<WeatherConfig | null>('hiam_weatherConfig', null)
  );

  const [tripsList, setTripsList] = useState<TripItem[]>(() =>
    readStorage<TripItem[]>('hiam_tripsList', [])
  );

  const [travelModeActive, setTravelModeActive] = useState<boolean>(() =>
    readStorage<boolean>('hiam_travelModeActive', false)
  );

  const [travelChecklist, setTravelChecklist] = useState<TravelChecklistItem[]>(() => {
    const stored = readStorage<TravelChecklistItem[]>('hiam_travelChecklist', []);
    return stored.length > 0 ? stored : DEFAULT_TRAVEL_CHECKLIST;
  });

  const [importantDates, setImportantDates] = useState<ImportantDateItem[]>(() =>
    readStorage<ImportantDateItem[]>('hiam_importantDates', [])
  );

  const [trashItems, setTrashItems] = useState<TrashItem[]>(() =>
    readStorage<TrashItem[]>('hiam_trashItems', [])
  );

  const [viagensSubTab, setViagensSubTab] = useState<ViagensSubTab>('viagens');
  const [viagensNavNonce, setViagensNavNonce] = useState(0);

  const [currentAdmin, setCurrentAdmin] = useState<AdminUser | null>(() => {
    const stored = readStorage<AdminUser[]>('hiam_adminsList', [DEFAULT_ADMIN]);
    return stored.find((a) => a.vip) || stored[0] || DEFAULT_ADMIN;
  });

  const [pendingProtectedTab, setPendingProtectedTab] = useState<TabId | null>(null);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [homePayTarget, setHomePayTarget] = useState<AccessAccount | null>(null);
  const [tvNavigationTarget, setTvNavigationTarget] = useState<TvNavigationTarget | null>(null);
  const [automacaoNavigationTarget, setAutomacaoNavigationTarget] =
    useState<AutomacaoNavigationTarget | null>(null);
  const [syncStatusLabel, setSyncStatusLabel] = useState('Web Sincronizada');
  const [cloudListenerVersion, setCloudListenerVersion] = useState(0);
  const cloudBlockedRef = useRef(false);
  const cloudPermissionWarnedRef = useRef(false);
  const [lastSyncTime, setLastSyncTime] = useState(() =>
    new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [financeiroSyncTick, setFinanceiroSyncTick] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<{
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const notify = useCallback(
    (
      text: string,
      variant: 'success' | 'error' | 'info' = 'info',
      options?: { undoLabel?: string; onUndo?: () => void; durationMs?: number }
    ) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [
        ...prev,
        {
          id,
          text,
          variant,
          undoLabel: options?.undoLabel,
          onUndo: options?.onUndo,
        },
      ]);
      const duration = options?.durationMs ?? (options?.onUndo ? 6500 : 3200);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    },
    []
  );

  const updateTimestamp = useCallback(() => {
    const agora = new Date();
    setLastSyncTime(
      agora.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
  }, []);

  // Refs for latest state during cloud sync
  const stateRef = useRef({
    mediaList,
    acessosList,
    senhasPessoaisList,
    adminsList,
    devicesList: devices,
    comprasList,
    comprasListaPadrao: listaPadrao,
    tarefasList,
    tarefasListaPadrao,
    saudeByUser,
    notificationPrefs,
    houseNotes,
    weatherConfig,
    tripsList,
    travelModeActive,
    travelChecklist,
    importantDates,
    trashItems,
  });
  stateRef.current = {
    mediaList,
    acessosList,
    senhasPessoaisList,
    adminsList,
    devicesList: devices,
    comprasList,
    comprasListaPadrao: listaPadrao,
    tarefasList,
    tarefasListaPadrao,
    saudeByUser,
    notificationPrefs,
    houseNotes,
    weatherConfig,
    tripsList,
    travelModeActive,
    travelChecklist,
    importantDates,
    trashItems,
  };

  const persistAll = useCallback(
    (next: {
      mediaList?: MediaItem[];
      acessosList?: AccessAccount[];
      senhasPessoaisList?: PersonalCredential[];
      adminsList?: AdminUser[];
      devicesList?: SmartDevice[];
      comprasList?: ShoppingItem[];
      comprasListaPadrao?: ShoppingItem[];
      tarefasList?: TaskItem[];
      tarefasListaPadrao?: TaskItem[];
      saudeByUser?: Record<string, HealthData>;
      notificationPrefs?: NotificationPrefs;
      houseNotes?: HouseNote[];
      weatherConfig?: WeatherConfig | null;
      tripsList?: TripItem[];
      travelModeActive?: boolean;
      travelChecklist?: TravelChecklistItem[];
      importantDates?: ImportantDateItem[];
      trashItems?: TrashItem[];
    }) => {
      const merged = {
        mediaList: next.mediaList ?? stateRef.current.mediaList,
        acessosList: next.acessosList ?? stateRef.current.acessosList,
        senhasPessoaisList: next.senhasPessoaisList ?? stateRef.current.senhasPessoaisList,
        adminsList: next.adminsList ?? stateRef.current.adminsList,
        devicesList: next.devicesList ?? stateRef.current.devicesList,
        comprasList: next.comprasList ?? stateRef.current.comprasList,
        comprasListaPadrao: next.comprasListaPadrao ?? stateRef.current.comprasListaPadrao,
        tarefasList: next.tarefasList ?? stateRef.current.tarefasList,
        tarefasListaPadrao: next.tarefasListaPadrao ?? stateRef.current.tarefasListaPadrao,
        saudeByUser: next.saudeByUser ?? stateRef.current.saudeByUser,
        notificationPrefs: next.notificationPrefs ?? stateRef.current.notificationPrefs,
        houseNotes: next.houseNotes ?? stateRef.current.houseNotes,
        weatherConfig:
          next.weatherConfig !== undefined
            ? next.weatherConfig
            : stateRef.current.weatherConfig,
        tripsList: next.tripsList ?? stateRef.current.tripsList,
        travelModeActive: next.travelModeActive ?? stateRef.current.travelModeActive,
        travelChecklist: next.travelChecklist ?? stateRef.current.travelChecklist,
        importantDates: next.importantDates ?? stateRef.current.importantDates,
        trashItems: next.trashItems ?? stateRef.current.trashItems,
      };

      localStorage.setItem('hiam_mediaList', JSON.stringify(merged.mediaList));
      localStorage.setItem('hiam_acessosList', JSON.stringify(merged.acessosList));
      localStorage.setItem(
        'hiam_senhasPessoaisList',
        JSON.stringify(merged.senhasPessoaisList)
      );
      localStorage.setItem('hiam_adminsList', JSON.stringify(merged.adminsList));
      localStorage.setItem('hiam_devicesList', JSON.stringify(merged.devicesList));
      localStorage.setItem('hiam_comprasList', JSON.stringify(merged.comprasList));
      localStorage.setItem(
        'hiam_comprasListaPadrao',
        JSON.stringify(merged.comprasListaPadrao)
      );
      localStorage.setItem('hiam_tarefasList', JSON.stringify(merged.tarefasList));
      localStorage.setItem(
        'hiam_tarefasListaPadrao',
        JSON.stringify(merged.tarefasListaPadrao)
      );
      localStorage.setItem('hiam_saudeByUser', JSON.stringify(merged.saudeByUser));
      localStorage.setItem(
        'hiam_notificationPrefs',
        JSON.stringify(merged.notificationPrefs)
      );
      localStorage.setItem('hiam_houseNotes', JSON.stringify(merged.houseNotes));
      if (merged.weatherConfig) {
        localStorage.setItem('hiam_weatherConfig', JSON.stringify(merged.weatherConfig));
      }
      localStorage.setItem('hiam_tripsList', JSON.stringify(merged.tripsList));
      localStorage.setItem('hiam_travelModeActive', JSON.stringify(merged.travelModeActive));
      localStorage.setItem('hiam_travelChecklist', JSON.stringify(merged.travelChecklist));
      localStorage.setItem('hiam_importantDates', JSON.stringify(merged.importantDates));
      localStorage.setItem('hiam_trashItems', JSON.stringify(merged.trashItems));
      updateTimestamp();

      const cloudPayload = {
        ...merged,
        weatherConfig: merged.weatherConfig || undefined,
      };

      if (!cloudBlockedRef.current) {
        saveToCloud(cloudPayload).catch((e) => {
          if (isFirestorePermissionError(e)) {
            cloudBlockedRef.current = true;
            setSyncStatusLabel('Modo Local');
            if (!cloudPermissionWarnedRef.current) {
              cloudPermissionWarnedRef.current = true;
              console.warn(
                'Sincronização em nuvem pausada: permissão negada no Firestore (teste-a69c4). Os dados continuam salvos localmente.'
              );
            }
            return;
          }
          console.error('Erro ao sincronizar com o Firebase:', e);
        });
      }
    },
    [updateTimestamp]
  );

  // Firebase Firestore Real-time Sync
  useEffect(() => {
    let active = true;
    let unsubscribeFn: (() => void) | null = null;
    unsubscribeFn = subscribeToCloud(
      (dados) => {
        if (!active) return;
        cloudBlockedRef.current = false;
        cloudPermissionWarnedRef.current = false;
        setSyncStatusLabel('Web Sincronizada');
        if (dados) {
          if (dados.mediaList) {
            setMediaList(dados.mediaList);
            localStorage.setItem('hiam_mediaList', JSON.stringify(dados.mediaList));
          }
          if (dados.acessosList) {
            setAcessosList(dados.acessosList);
            localStorage.setItem('hiam_acessosList', JSON.stringify(dados.acessosList));
          }
          if (dados.senhasPessoaisList) {
            setSenhasPessoaisList(dados.senhasPessoaisList);
            localStorage.setItem(
              'hiam_senhasPessoaisList',
              JSON.stringify(dados.senhasPessoaisList)
            );
          }
          if (dados.adminsList && dados.adminsList.length > 0) {
            setAdminsList(dados.adminsList);
            localStorage.setItem('hiam_adminsList', JSON.stringify(dados.adminsList));
            setCurrentAdmin((prev) => {
              if (!prev) return dados.adminsList!.find((a) => a.vip) || dados.adminsList![0];
              return dados.adminsList!.find((a) => a.login === prev.login) || prev;
            });
          }
          if (dados.devicesList) {
            let incoming = dados.devicesList;
            if (
              localStorage.getItem('hiam_devices_seeded_v2') !== '1' &&
              incoming.length === 1 &&
              incoming[0]?.id === 'luz-sala'
            ) {
              localStorage.setItem('hiam_devices_seeded_v2', '1');
              incoming = [incoming[0], ...DEFAULT_DEVICES.slice(1)];
              saveToCloud({ devicesList: incoming }).catch(() => null);
            }
            setDevices(incoming);
            localStorage.setItem('hiam_devicesList', JSON.stringify(incoming));
          }
          if (dados.comprasList) {
            let incoming = dados.comprasList;
            const hasSeededItem = incoming.some((i) => i.id >= 10001 && i.id <= 10055);
            if (hasSeededItem) {
              localStorage.setItem('hiam_compras_seeded_v1', '1');
            } else if (localStorage.getItem('hiam_compras_seeded_v1') !== '1') {
              localStorage.setItem('hiam_compras_seeded_v1', '1');
              const existingNames = new Set(incoming.map((i) => i.nome.trim().toLowerCase()));
              const missing = DEFAULT_COMPRAS_SUPERMERCADO.filter(
                (d) => !existingNames.has(d.nome.trim().toLowerCase())
              );
              if (missing.length > 0) {
                incoming = [...incoming, ...missing];
                saveToCloud({ comprasList: incoming }).catch(() => null);
              }
            }
            setComprasList(incoming);
            localStorage.setItem('hiam_comprasList', JSON.stringify(incoming));
          } else if (localStorage.getItem('hiam_compras_seeded_v1') !== '1') {
            localStorage.setItem('hiam_compras_seeded_v1', '1');
            setComprasList(DEFAULT_COMPRAS_SUPERMERCADO);
            localStorage.setItem(
              'hiam_comprasList',
              JSON.stringify(DEFAULT_COMPRAS_SUPERMERCADO)
            );
            saveToCloud({ comprasList: DEFAULT_COMPRAS_SUPERMERCADO }).catch(() => null);
          }
          if (dados.comprasListaPadrao && dados.comprasListaPadrao.length > 0) {
            setListaPadrao(dados.comprasListaPadrao);
            localStorage.setItem(
              'hiam_comprasListaPadrao',
              JSON.stringify(dados.comprasListaPadrao)
            );
          }
          if (dados.tarefasList) {
            setTarefasList(dados.tarefasList);
            localStorage.setItem('hiam_tarefasList', JSON.stringify(dados.tarefasList));
            localStorage.setItem('hiam_tarefas_seeded_v1', '1');
          } else {
            localStorage.setItem('hiam_tarefas_seeded_v1', '1');
            setTarefasList(DEFAULT_TAREFAS);
            localStorage.setItem('hiam_tarefasList', JSON.stringify(DEFAULT_TAREFAS));
            saveToCloud({ tarefasList: DEFAULT_TAREFAS }).catch(() => null);
          }
          if (dados.tarefasListaPadrao && dados.tarefasListaPadrao.length > 0) {
            setTarefasListaPadrao(dados.tarefasListaPadrao);
            localStorage.setItem(
              'hiam_tarefasListaPadrao',
              JSON.stringify(dados.tarefasListaPadrao)
            );
          }
          if (dados.saudeByUser && Object.keys(dados.saudeByUser).length > 0) {
            setSaudeByUser(dados.saudeByUser);
            localStorage.setItem('hiam_saudeByUser', JSON.stringify(dados.saudeByUser));
          } else if (dados.saudeData) {
            const migrated = { admin: dados.saudeData };
            setSaudeByUser(migrated);
            localStorage.setItem('hiam_saudeByUser', JSON.stringify(migrated));
          }
          if (dados.notificationPrefs && typeof dados.notificationPrefs === 'object') {
            const mergedPrefs: NotificationPrefs = {
              ...DEFAULT_NOTIFICATION_PREFS,
              ...dados.notificationPrefs,
            };
            setNotificationPrefs(mergedPrefs);
            localStorage.setItem('hiam_notificationPrefs', JSON.stringify(mergedPrefs));
          }
          if (Array.isArray(dados.houseNotes)) {
            setHouseNotes(dados.houseNotes);
            localStorage.setItem('hiam_houseNotes', JSON.stringify(dados.houseNotes));
          }
          if (dados.weatherConfig) {
            setWeatherConfig(dados.weatherConfig);
            localStorage.setItem('hiam_weatherConfig', JSON.stringify(dados.weatherConfig));
          }
          if (Array.isArray(dados.tripsList)) {
            setTripsList(dados.tripsList);
            localStorage.setItem('hiam_tripsList', JSON.stringify(dados.tripsList));
          }
          if (typeof dados.travelModeActive === 'boolean') {
            setTravelModeActive(dados.travelModeActive);
            localStorage.setItem(
              'hiam_travelModeActive',
              JSON.stringify(dados.travelModeActive)
            );
          }
          if (Array.isArray(dados.travelChecklist) && dados.travelChecklist.length > 0) {
            setTravelChecklist(dados.travelChecklist);
            localStorage.setItem('hiam_travelChecklist', JSON.stringify(dados.travelChecklist));
          }
          if (Array.isArray(dados.importantDates)) {
            setImportantDates(dados.importantDates);
            localStorage.setItem('hiam_importantDates', JSON.stringify(dados.importantDates));
          }
          if (Array.isArray(dados.trashItems)) {
            setTrashItems(dados.trashItems);
            localStorage.setItem('hiam_trashItems', JSON.stringify(dados.trashItems));
          }

          // Mirror per-user financeiro_<login> state into localStorage so other devices
          // stay updated even before opening the Financeiro tab.
          const rawDados = dados as Record<string, unknown>;
          const knownAdmins =
            dados.adminsList && dados.adminsList.length > 0
              ? dados.adminsList
              : stateRef.current.adminsList;
          const slugToLogin = new Map<string, string>();
          for (const adm of knownAdmins) {
            const rawLogin = adm.login.trim().toLowerCase();
            if (rawLogin) slugToLogin.set(toFinanceiroDocKey(rawLogin), rawLogin);
          }

          for (const [fieldKey, fieldVal] of Object.entries(rawDados)) {
            if (!fieldKey.startsWith('financeiro_') || fieldKey.endsWith('_updatedAt')) {
              continue;
            }
            if (!fieldVal || typeof fieldVal !== 'object') continue;
            const userSlug = slugToLogin.get(fieldKey) || fieldKey.slice('financeiro_'.length);
            if (!userSlug) continue;
            const cloudUpdatedAt = rawDados[`${fieldKey}_updatedAt`];
            const cloudMs =
              typeof cloudUpdatedAt === 'string' ? Date.parse(cloudUpdatedAt) : 0;
            const localSavedStr = localStorage.getItem(`fluxopessoal_last_saved_${userSlug}`);
            const localMs = localSavedStr ? Date.parse(localSavedStr) : 0;
            if (!localSavedStr || Number.isNaN(localMs) || (cloudMs > 0 && cloudMs >= localMs)) {
              try {
                localStorage.setItem(
                  `fluxopessoal_state_v1_${userSlug}`,
                  JSON.stringify(fieldVal)
                );
                if (typeof cloudUpdatedAt === 'string' && cloudUpdatedAt) {
                  localStorage.setItem(
                    `fluxopessoal_last_saved_${userSlug}`,
                    cloudUpdatedAt
                  );
                }
              } catch {
                // Ignore localStorage quota issues
              }
            }
          }

          updateTimestamp();
        } else {
          saveToCloud({
            mediaList: stateRef.current.mediaList,
            acessosList: stateRef.current.acessosList,
            senhasPessoaisList: stateRef.current.senhasPessoaisList,
            adminsList: stateRef.current.adminsList,
            devicesList: stateRef.current.devicesList,
            comprasList: stateRef.current.comprasList,
            comprasListaPadrao: stateRef.current.comprasListaPadrao,
            tarefasList: stateRef.current.tarefasList,
            tarefasListaPadrao: stateRef.current.tarefasListaPadrao,
            saudeByUser: stateRef.current.saudeByUser,
            notificationPrefs: stateRef.current.notificationPrefs,
          }).catch((e) => {
            if (isFirestorePermissionError(e)) {
              cloudBlockedRef.current = true;
              setSyncStatusLabel('Modo Local');
              return;
            }
            console.error('Erro ao inicializar nuvem:', e);
          });
        }
      },
      (err) => {
        if (!active) return;
        if (isFirestorePermissionError(err)) {
          cloudBlockedRef.current = true;
          setSyncStatusLabel('Modo Local');
          if (!cloudPermissionWarnedRef.current) {
            cloudPermissionWarnedRef.current = true;
            console.warn(
              'Firebase Firestore retornou permissão negada (teste-a69c4). O aplicativo está operando em modo local até que as regras do Firestore sejam atualizadas.'
            );
          }
          if (unsubscribeFn) {
            unsubscribeFn();
            unsubscribeFn = null;
          }
          return;
        }
        console.error('Erro no listener onSnapshot do Firebase:', err);
      }
    );

    return () => {
      active = false;
      if (unsubscribeFn) {
        unsubscribeFn();
        unsubscribeFn = null;
      }
    };
  }, [updateTimestamp, cloudListenerVersion]);

  // 5-minute inactivity auto-lock
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        setPendingProtectedTab(null);
        setPendingAction(null);
        setHomePayTarget(null);
        setCurrentAdmin(
          stateRef.current.adminsList.find((a) => a.vip) ||
            stateRef.current.adminsList[0] ||
            null
        );
        setActiveTab('home');
      }, TEMPO_LIMITE_INATIVIDADE);
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'] as const;
    events.forEach((ev) => window.addEventListener(ev, resetTimer));
    resetTimer();

    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, []);

  const handleForceRefresh = async () => {
    setIsSyncing(true);
    setSyncStatusLabel('A atualizar...');
    try {
      const dados = await fetchFromCloudOnce();
      if (dados) {
        if (dados.mediaList) setMediaList(dados.mediaList);
        if (dados.acessosList) setAcessosList(dados.acessosList);
        if (dados.senhasPessoaisList) setSenhasPessoaisList(dados.senhasPessoaisList);
        if (dados.adminsList && dados.adminsList.length > 0) {
          setAdminsList(dados.adminsList);
        }
        if (dados.devicesList) {
          setDevices(dados.devicesList);
          localStorage.setItem('hiam_devicesList', JSON.stringify(dados.devicesList));
        }
        if (dados.comprasList) {
          setComprasList(dados.comprasList);
          localStorage.setItem('hiam_comprasList', JSON.stringify(dados.comprasList));
        }
        if (dados.comprasListaPadrao && dados.comprasListaPadrao.length > 0) {
          setListaPadrao(dados.comprasListaPadrao);
          localStorage.setItem(
            'hiam_comprasListaPadrao',
            JSON.stringify(dados.comprasListaPadrao)
          );
        }
        if (dados.tarefasList) {
          setTarefasList(dados.tarefasList);
          localStorage.setItem('hiam_tarefasList', JSON.stringify(dados.tarefasList));
        }
        if (dados.tarefasListaPadrao && dados.tarefasListaPadrao.length > 0) {
          setTarefasListaPadrao(dados.tarefasListaPadrao);
          localStorage.setItem(
            'hiam_tarefasListaPadrao',
            JSON.stringify(dados.tarefasListaPadrao)
          );
        }
        if (dados.saudeByUser && Object.keys(dados.saudeByUser).length > 0) {
          setSaudeByUser(dados.saudeByUser);
          localStorage.setItem('hiam_saudeByUser', JSON.stringify(dados.saudeByUser));
        } else if (dados.saudeData) {
          const migrated = { admin: dados.saudeData };
          setSaudeByUser(migrated);
          localStorage.setItem('hiam_saudeByUser', JSON.stringify(migrated));
        }
        if (dados.notificationPrefs && typeof dados.notificationPrefs === 'object') {
          const mergedPrefs: NotificationPrefs = {
            ...DEFAULT_NOTIFICATION_PREFS,
            ...dados.notificationPrefs,
          };
          setNotificationPrefs(mergedPrefs);
          localStorage.setItem('hiam_notificationPrefs', JSON.stringify(mergedPrefs));
        }
        if (Array.isArray(dados.houseNotes)) {
          setHouseNotes(dados.houseNotes);
          localStorage.setItem('hiam_houseNotes', JSON.stringify(dados.houseNotes));
        }
        if (dados.weatherConfig) {
          setWeatherConfig(dados.weatherConfig);
          localStorage.setItem('hiam_weatherConfig', JSON.stringify(dados.weatherConfig));
        }
        if (Array.isArray(dados.tripsList)) {
          setTripsList(dados.tripsList);
          localStorage.setItem('hiam_tripsList', JSON.stringify(dados.tripsList));
        }
        if (typeof dados.travelModeActive === 'boolean') {
          setTravelModeActive(dados.travelModeActive);
          localStorage.setItem('hiam_travelModeActive', JSON.stringify(dados.travelModeActive));
        }
        if (Array.isArray(dados.travelChecklist) && dados.travelChecklist.length > 0) {
          setTravelChecklist(dados.travelChecklist);
          localStorage.setItem('hiam_travelChecklist', JSON.stringify(dados.travelChecklist));
        }
        if (Array.isArray(dados.importantDates)) {
          setImportantDates(dados.importantDates);
          localStorage.setItem('hiam_importantDates', JSON.stringify(dados.importantDates));
        }
        if (Array.isArray(dados.trashItems)) {
          setTrashItems(dados.trashItems);
          localStorage.setItem('hiam_trashItems', JSON.stringify(dados.trashItems));
        }
        const rawDados = dados as Record<string, unknown>;
        const knownAdmins =
          dados.adminsList && dados.adminsList.length > 0
            ? dados.adminsList
            : stateRef.current.adminsList;
        const slugToLogin = new Map<string, string>();
        for (const adm of knownAdmins) {
          const rawLogin = adm.login.trim().toLowerCase();
          if (rawLogin) slugToLogin.set(toFinanceiroDocKey(rawLogin), rawLogin);
        }

        for (const [fieldKey, fieldVal] of Object.entries(rawDados)) {
          if (!fieldKey.startsWith('financeiro_') || fieldKey.endsWith('_updatedAt')) {
            continue;
          }
          if (!fieldVal || typeof fieldVal !== 'object') continue;
          const userSlug = slugToLogin.get(fieldKey) || fieldKey.slice('financeiro_'.length);
          if (!userSlug) continue;
          try {
            localStorage.setItem(
              `fluxopessoal_state_v1_${userSlug}`,
              JSON.stringify(fieldVal)
            );
            const cloudUpdatedAt = rawDados[`${fieldKey}_updatedAt`];
            if (typeof cloudUpdatedAt === 'string' && cloudUpdatedAt) {
              localStorage.setItem(`fluxopessoal_last_saved_${userSlug}`, cloudUpdatedAt);
            }
          } catch {
            // Ignore localStorage quota issues
          }
        }
      }
      setFinanceiroSyncTick((n) => n + 1);
      cloudBlockedRef.current = false;
      cloudPermissionWarnedRef.current = false;
      setCloudListenerVersion((v) => v + 1);
      setSyncStatusLabel('Web Sincronizada');
      updateTimestamp();
      notify('Dispositivos atualizados com sucesso a partir da nuvem!', 'success');
    } catch (err) {
      if (isFirestorePermissionError(err)) {
        cloudBlockedRef.current = true;
        setSyncStatusLabel('Modo Local');
        notify(
          'Sem permissão no Firestore (teste-a69c4). Atualize as regras no Firebase Console; dados salvos localmente.',
          'info'
        );
      } else {
        setSyncStatusLabel('Modo Local');
        notify('Atualizado localmente.', 'info');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCopy = (texto: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(texto)
        .then(() => notify(`Copiado: ${texto}`, 'success'))
        .catch(() => notify('Não foi possível copiar.', 'error'));
    } else {
      notify(`Valor: ${texto}`, 'info');
    }
  };

  const handleRequestProtectedTab = useCallback((tab: TabId) => {
    setPendingAction(null);
    setPendingProtectedTab(tab);
  }, []);

  const handleHomePayBill = useCallback((acc: AccessAccount) => {
    setPendingAction(() => () => setHomePayTarget(acc));
    setPendingProtectedTab('home');
  }, []);

  const handleOpenMediaFromSearch = useCallback((item: MediaItem) => {
    const category =
      item.tipo === 'Filme' ? 'filmes' : item.tipo === 'Série' ? 'series' : 'animes';
    setTvNavigationTarget({ category, itemId: item.id, nonce: Date.now() });
    setActiveTab('tv');
  }, []);

  const handleOpenDeviceFromSearch = useCallback((dev: SmartDevice) => {
    const category = inferDeviceCategory(dev);
    setAutomacaoNavigationTarget({ category, deviceId: dev.id, nonce: Date.now() });
    setActiveTab('automacao');
  }, []);

  const handleAuthenticate = async (
    login: string,
    senha: string
  ): Promise<boolean> => {
    const found = adminsList.find((adm) => adm.login === login);
    if (!found) return false;
    const valid = await verifyAdminPassword(senha, found.senha);
    if (!valid) return false;

    let activeUser = found;
    if (!isHashedPassword(found.senha)) {
      const hashed = await hashAdminPassword(senha);
      activeUser = { ...found, senha: hashed };
      const upgradedList = adminsList.map((a) =>
        a.id === found.id ? activeUser : a
      );
      setAdminsList(upgradedList);
      persistAll({ adminsList: upgradedList });
    }

    setCurrentAdmin(activeUser);
    const act = pendingAction;
    const targetTab = pendingProtectedTab;
    setPendingAction(null);
    setPendingProtectedTab(null);
    if (act) {
      act();
    } else if (targetTab) {
      if (!canAccessTab(activeUser, targetTab)) {
        notify('Este usuário não tem permissão para acessar esta aba.', 'error');
        setActiveTab('home');
        return true;
      }
      setActiveTab(targetTab);
    }
    return true;
  };

  const MAX_TRASH_ITEMS = 80;

  const pushDeletedToTrash = useCallback(
    <T extends { id: number }>(
      entityType: TrashEntityType,
      entityLabel: string,
      prevList: T[],
      nextList: T[],
      getName: (item: T) => string,
      restoreFn: (restoredItems: T[]) => void
    ): TrashItem[] => {
      const nextIds = new Set(nextList.map((i) => i.id));
      const removed = prevList.filter((i) => !nextIds.has(i.id));
      if (removed.length === 0) return stateRef.current.trashItems;

      const stamp = new Date().toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
      const created: TrashItem[] = removed.map((item, idx) => ({
        id: `${entityType}-${item.id}-${Date.now()}-${idx}`,
        entityType,
        entityLabel,
        itemName: getName(item) || 'Item sem nome',
        deletedAt: stamp,
        data: item,
      }));
      const createdIds = new Set(created.map((c) => c.id));
      const nextTrash = [...created, ...stateRef.current.trashItems].slice(0, MAX_TRASH_ITEMS);
      setTrashItems(nextTrash);

      notify(
        removed.length === 1
          ? `"${created[0].itemName}" movido para a Lixeira.`
          : `${removed.length} itens de ${entityLabel} movidos para a Lixeira.`,
        'info',
        {
          undoLabel: 'Desfazer',
          onUndo: () => {
            restoreFn(removed);
            const cleanedTrash = stateRef.current.trashItems.filter(
              (t) => !createdIds.has(t.id)
            );
            setTrashItems(cleanedTrash);
            persistAll({ trashItems: cleanedTrash });
            notify('Item restaurado!', 'success');
          },
        }
      );

      return nextTrash;
    },
    [notify, persistAll]
  );

  const handleSaveMediaList = (nextList: MediaItem[]) => {
    const nextTrash = pushDeletedToTrash(
      'tv',
      'TV / Séries',
      mediaList,
      nextList,
      (m) => m.nome,
      (items) => {
        const merged = [...stateRef.current.mediaList, ...items];
        setMediaList(merged);
        persistAll({ mediaList: merged });
      }
    );
    setMediaList(nextList);
    persistAll({ mediaList: nextList, trashItems: nextTrash });
  };

  const handleSaveAcessos = (nextAcessos: AccessAccount[]) => {
    const nextTrash = pushDeletedToTrash(
      'contas',
      'Contas / Senhas da Casa',
      acessosList,
      nextAcessos,
      (a) => `${a.tipoConta} · ${a.nome}`,
      (items) => {
        const merged = [...stateRef.current.acessosList, ...items];
        setAcessosList(merged);
        persistAll({ acessosList: merged });
      }
    );
    setAcessosList(nextAcessos);
    persistAll({ acessosList: nextAcessos, trashItems: nextTrash });
  };

  const handleSaveSenhasPessoais = (nextSenhas: PersonalCredential[]) => {
    const nextTrash = pushDeletedToTrash(
      'senhas-pessoais',
      'Senhas Pessoais',
      senhasPessoaisList,
      nextSenhas,
      (s) => s.servico,
      (items) => {
        const merged = [...stateRef.current.senhasPessoaisList, ...items];
        setSenhasPessoaisList(merged);
        persistAll({ senhasPessoaisList: merged });
      }
    );
    setSenhasPessoaisList(nextSenhas);
    persistAll({ senhasPessoaisList: nextSenhas, trashItems: nextTrash });
  };

  const handleSaveAdmins = (nextAdmins: AdminUser[], updatedCurrent?: AdminUser) => {
    setAdminsList(nextAdmins);
    if (updatedCurrent) setCurrentAdmin(updatedCurrent);
    persistAll({ adminsList: nextAdmins });
  };

  const handleSaveDevices = (nextDevices: SmartDevice[]) => {
    setDevices(nextDevices);
    persistAll({ devicesList: nextDevices });
  };

  const handleToggleDevice = (id: string) => {
    const target = devices.find((d) => d.id === id);
    if (!target) return;
    const nextAtivo = !target.ativo;
    const nextDevices = devices.map((d) =>
      d.id === id ? { ...d, ativo: nextAtivo } : d
    );
    setDevices(nextDevices);
    persistAll({ devicesList: nextDevices });

    if (target.ipLocal && target.ipProfile !== 'info_only') {
      void triggerLocalDeviceByIp(target, nextAtivo).then((res) => {
        if (!res.attempted) return;
        if (res.ok) {
          notify(res.message, 'success');
        } else {
          notify(res.message, res.blockedMixedContent ? 'info' : 'error');
        }
      });
    }

    if (target.webhookUrl) {
      fetch(buildApiUrl('/api/automacao/trigger'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: target.id,
          nome: target.nome,
          ativo: nextAtivo,
          webhookUrl: target.webhookUrl,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res: { ok?: boolean; error?: string } | null) => {
          if (res && !res.ok) {
            notify(res.error || 'Webhook do dispositivo retornou erro.', 'error');
          }
        })
        .catch(() => {
          notify('Não foi possível acionar o webhook do dispositivo.', 'error');
        });
    }
  };

  const handleSaveCompras = (nextCompras: ShoppingItem[]) => {
    const nextTrash = pushDeletedToTrash(
      'compras',
      'Compras',
      comprasList,
      nextCompras,
      (c) => c.nome,
      (items) => {
        const merged = [...items, ...stateRef.current.comprasList];
        setComprasList(merged);
        persistAll({ comprasList: merged });
      }
    );
    setComprasList(nextCompras);
    persistAll({ comprasList: nextCompras, trashItems: nextTrash });
  };

  const handleSaveListaPadrao = (nextPadrao: ShoppingItem[]) => {
    setListaPadrao(nextPadrao);
    persistAll({ comprasListaPadrao: nextPadrao });
  };

  const handleToggleCompra = (id: number) => {
    const now = new Date();
    const stamp = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    const nextCompras = comprasList.map((item) =>
      item.id === id
        ? {
            ...item,
            comprado: !item.comprado,
            compradoEm: !item.comprado ? stamp : undefined,
          }
        : item
    );
    handleSaveCompras(nextCompras);
  };

  const handleSaveTarefas = (nextTarefas: TaskItem[]) => {
    const nextTrash = pushDeletedToTrash(
      'tarefas',
      'Tarefas',
      tarefasList,
      nextTarefas,
      (t) => t.nome,
      (items) => {
        const merged = [...items, ...stateRef.current.tarefasList];
        setTarefasList(merged);
        persistAll({ tarefasList: merged });
      }
    );
    setTarefasList(nextTarefas);
    persistAll({ tarefasList: nextTarefas, trashItems: nextTrash });
  };

  const handleSaveTarefasListaPadrao = (nextPadrao: TaskItem[]) => {
    setTarefasListaPadrao(nextPadrao);
    persistAll({ tarefasListaPadrao: nextPadrao });
  };

  const handleToggleTarefa = (id: number) => {
    const now = new Date();
    const stamp = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    const nextTarefas = tarefasList.map((item) =>
      item.id === id
        ? {
            ...item,
            concluida: !item.concluida,
            concluidaEm: !item.concluida ? stamp : undefined,
          }
        : item
    );
    handleSaveTarefas(nextTarefas);
  };

  const activeSaudeLogin = (currentAdmin?.login || 'admin').trim().toLowerCase();
  const currentSaudeData = useMemo(
    () => saudeByUser[activeSaudeLogin] || createDefaultSaudeData(),
    [saudeByUser, activeSaudeLogin]
  );

  const handleSaveSaude = (nextSaude: HealthData) => {
    const updated = {
      ...saudeByUser,
      [activeSaudeLogin]: nextSaude,
    };
    setSaudeByUser(updated);
    persistAll({ saudeByUser: updated });
  };

  const handleSaveNotificationPrefs = useCallback(
    (nextPrefs: NotificationPrefs) => {
      setNotificationPrefs(nextPrefs);
      persistAll({ notificationPrefs: nextPrefs });
    },
    [persistAll]
  );

  const activeAlerts = useMemo(
    () =>
      computeActiveAlerts({
        acessosList,
        importantDates,
        tarefasList,
        comprasList,
        prefs: notificationPrefs,
      }),
    [acessosList, importantDates, tarefasList, comprasList, notificationPrefs]
  );

  useEffect(() => {
    if (!notificationPrefs.enabled || activeAlerts.length === 0) return;
    void dispatchPendingDeviceAlerts(activeAlerts, notificationPrefs);
  }, [activeAlerts, notificationPrefs]);

  const handleSaveHouseNotes = (nextNotes: HouseNote[]) => {
    const nextTrash = pushDeletedToTrash(
      'recados',
      'Recados',
      houseNotes,
      nextNotes,
      (n) => n.texto.slice(0, 60),
      (items) => {
        const merged = [...items, ...stateRef.current.houseNotes];
        setHouseNotes(merged);
        persistAll({ houseNotes: merged });
      }
    );
    setHouseNotes(nextNotes);
    persistAll({ houseNotes: nextNotes, trashItems: nextTrash });
  };

  const handleSaveWeatherConfig = (nextConfig: WeatherConfig) => {
    setWeatherConfig(nextConfig);
    persistAll({ weatherConfig: nextConfig });
  };

  const handleSaveTrips = (nextTrips: TripItem[]) => {
    const nextTrash = pushDeletedToTrash(
      'viagens',
      'Viagens',
      tripsList,
      nextTrips,
      (t) => t.destino,
      (items) => {
        const merged = [...items, ...stateRef.current.tripsList];
        setTripsList(merged);
        persistAll({ tripsList: merged });
      }
    );
    setTripsList(nextTrips);
    persistAll({ tripsList: nextTrips, trashItems: nextTrash });
  };

  const handleToggleTravelMode = (active: boolean) => {
    setTravelModeActive(active);
    persistAll({ travelModeActive: active });
  };

  const handleSaveTravelChecklist = (nextChecklist: TravelChecklistItem[]) => {
    setTravelChecklist(nextChecklist);
    persistAll({ travelChecklist: nextChecklist });
  };

  const handleSaveImportantDates = (nextDates: ImportantDateItem[]) => {
    const nextTrash = pushDeletedToTrash(
      'datas',
      'Datas / Aniversários',
      importantDates,
      nextDates,
      (d) => d.titulo,
      (items) => {
        const merged = [...stateRef.current.importantDates, ...items];
        setImportantDates(merged);
        persistAll({ importantDates: merged });
      }
    );
    setImportantDates(nextDates);
    persistAll({ importantDates: nextDates, trashItems: nextTrash });
  };

  const handleRestoreTrashItem = (trashId: string) => {
    const entry = trashItems.find((t) => t.id === trashId);
    if (!entry) return;
    const nextTrash = trashItems.filter((t) => t.id !== trashId);
    const payload: Parameters<typeof persistAll>[0] = { trashItems: nextTrash };

    switch (entry.entityType) {
      case 'compras': {
        const next = [entry.data as ShoppingItem, ...comprasList];
        setComprasList(next);
        payload.comprasList = next;
        break;
      }
      case 'tarefas': {
        const next = [entry.data as TaskItem, ...tarefasList];
        setTarefasList(next);
        payload.tarefasList = next;
        break;
      }
      case 'contas': {
        const next = [...acessosList, entry.data as AccessAccount];
        setAcessosList(next);
        payload.acessosList = next;
        break;
      }
      case 'senhas-pessoais': {
        const next = [...senhasPessoaisList, entry.data as PersonalCredential];
        setSenhasPessoaisList(next);
        payload.senhasPessoaisList = next;
        break;
      }
      case 'tv': {
        const next = [...mediaList, entry.data as MediaItem];
        setMediaList(next);
        payload.mediaList = next;
        break;
      }
      case 'recados': {
        const next = [entry.data as HouseNote, ...houseNotes];
        setHouseNotes(next);
        payload.houseNotes = next;
        break;
      }
      case 'viagens': {
        const next = [entry.data as TripItem, ...tripsList];
        setTripsList(next);
        payload.tripsList = next;
        break;
      }
      case 'datas': {
        const next = [...importantDates, entry.data as ImportantDateItem];
        setImportantDates(next);
        payload.importantDates = next;
        break;
      }
    }

    setTrashItems(nextTrash);
    persistAll(payload);
    notify(`"${entry.itemName}" restaurado!`, 'success');
  };

  const handleDeleteTrashItem = (trashId: string) => {
    const nextTrash = trashItems.filter((t) => t.id !== trashId);
    setTrashItems(nextTrash);
    persistAll({ trashItems: nextTrash });
    notify('Item removido definitivamente.', 'info');
  };

  const handleEmptyTrash = () => {
    setTrashItems([]);
    persistAll({ trashItems: [] });
    notify('Lixeira esvaziada.', 'info');
  };

  const handleOpenViagensSubTab = (sub: ViagensSubTab) => {
    setViagensSubTab(sub);
    setViagensNavNonce((n) => n + 1);
    setActiveTab('viagens');
  };

  const isVipLogado = Boolean(currentAdmin && currentAdmin.vip === true);

  return (
    <div className="bg-slate-950 text-slate-100 font-sans min-h-dvh flex overflow-x-hidden">
      <Sidebar
        activeTab={activeTab}
        currentAdmin={currentAdmin}
        menuMinimizado={menuMinimizado}
        onToggleMinimizar={() => setMenuMinimizado((prev) => !prev)}
        onSelectTab={(tab) => {
          if (tab === 'tv') setTvNavigationTarget(null);
          if (tab === 'automacao') setAutomacaoNavigationTarget(null);
          setActiveTab(tab);
        }}
        onRequestProtectedTab={handleRequestProtectedTab}
        syncStatusLabel={syncStatusLabel}
        lastSyncTime={lastSyncTime}
        onForceRefresh={handleForceRefresh}
        isSyncing={isSyncing}
        alertCount={activeAlerts.length}
        alertsEnabled={notificationPrefs.enabled}
        onOpenAlerts={() => setAlertsModalOpen(true)}
      />

      <main
        className={
          activeTab === 'financeiro'
            ? 'flex-1 pt-14 md:pt-0 p-0 overflow-hidden bg-slate-950 relative min-w-0 h-dvh'
            : 'flex-1 pt-18 md:pt-5 p-3 sm:p-5 lg:p-6 xl:p-8 overflow-y-auto bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 relative min-w-0'
        }
      >
        {activeTab === 'home' && (
          <HomeTab
            devices={devices}
            mediaList={mediaList}
            acessosList={acessosList}
            senhasPessoaisList={senhasPessoaisList}
            comprasList={comprasList}
            tarefasList={tarefasList}
            saudeData={currentSaudeData}
            currentAdmin={currentAdmin}
            houseNotes={houseNotes}
            weatherConfig={weatherConfig}
            importantDates={importantDates}
            travelModeActive={travelModeActive}
            travelChecklist={travelChecklist}
            onSaveHouseNotes={handleSaveHouseNotes}
            onSaveWeatherConfig={handleSaveWeatherConfig}
            onOpenViagensSubTab={handleOpenViagensSubTab}
            onSelectTab={(tab) => {
              if (tab === 'tv') setTvNavigationTarget(null);
              if (tab === 'automacao') setAutomacaoNavigationTarget(null);
              setActiveTab(tab);
            }}
            onRequestProtectedTab={handleRequestProtectedTab}
            onToggleDevice={handleToggleDevice}
            onToggleCompra={handleToggleCompra}
            onToggleTarefa={handleToggleTarefa}
            onPayBill={handleHomePayBill}
            onOpenMedia={handleOpenMediaFromSearch}
            onOpenDevice={handleOpenDeviceFromSearch}
            onNotify={notify}
            alertCount={activeAlerts.length}
            alertsEnabled={notificationPrefs.enabled}
            onOpenAlerts={() => setAlertsModalOpen(true)}
          />
        )}

        {activeTab === 'automacao' && (
          <AutomacaoTab
            devices={devices}
            navigationTarget={automacaoNavigationTarget}
            onToggleDevice={handleToggleDevice}
            onSaveDevices={handleSaveDevices}
            onRequestConfirm={(message, onConfirm) =>
              setConfirmState({ message, onConfirm })
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'tv' && (
          <TvTab
            mediaList={mediaList}
            navigationTarget={tvNavigationTarget}
            onSaveMediaList={handleSaveMediaList}
            onNotify={notify}
          />
        )}

        {activeTab === 'compras' && (
          <ComprasTab
            comprasList={comprasList}
            listaPadrao={listaPadrao}
            onSaveCompras={handleSaveCompras}
            onSaveListaPadrao={handleSaveListaPadrao}
            onToggleCompra={handleToggleCompra}
            onRequestConfirm={(message, onConfirm) =>
              setConfirmState({ message, onConfirm })
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'tarefas' && (
          <TarefasTab
            tarefasList={tarefasList}
            listaPadrao={tarefasListaPadrao}
            adminsList={adminsList}
            onSaveTarefas={handleSaveTarefas}
            onSaveListaPadrao={handleSaveTarefasListaPadrao}
            onToggleTarefa={handleToggleTarefa}
            onRequestConfirm={(message, onConfirm) =>
              setConfirmState({ message, onConfirm })
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'viagens' && (
          <ViagensTab
            key={viagensNavNonce}
            tripsList={tripsList}
            travelModeActive={travelModeActive}
            travelChecklist={travelChecklist}
            importantDates={importantDates}
            initialSubTab={viagensSubTab}
            onSaveTrips={handleSaveTrips}
            onToggleTravelMode={handleToggleTravelMode}
            onSaveTravelChecklist={handleSaveTravelChecklist}
            onSaveImportantDates={handleSaveImportantDates}
            onRequestConfirm={(message, onConfirm) =>
              setConfirmState({ message, onConfirm })
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'saude' && (
          <SaudeTab
            saudeData={currentSaudeData}
            currentAdmin={currentAdmin}
            onSaveSaude={handleSaveSaude}
            onRequestConfirm={(message, onConfirm) =>
              setConfirmState({ message, onConfirm })
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'contas' && (
          <ContasSenhasTab
            mode="contas"
            acessosList={acessosList}
            isVip={isVipLogado}
            currentAdmin={currentAdmin}
            onSaveAcessos={handleSaveAcessos}
            onCopy={handleCopy}
            onFinanceiroLaunched={() => setFinanceiroSyncTick((n) => n + 1)}
            onRequestConfirm={(message, onConfirm) =>
              setConfirmState({ message, onConfirm })
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'senhas' && (
          <ContasSenhasTab
            mode="senhas"
            acessosList={acessosList}
            isVip={isVipLogado}
            currentAdmin={currentAdmin}
            onSaveAcessos={handleSaveAcessos}
            onCopy={handleCopy}
            onRequestConfirm={(message, onConfirm) =>
              setConfirmState({ message, onConfirm })
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'senhas-pessoais' && (
          <SenhasPessoaisTab
            senhasPessoaisList={senhasPessoaisList}
            currentAdmin={currentAdmin}
            onSaveSenhasPessoais={handleSaveSenhasPessoais}
            onCopy={handleCopy}
            onRequestConfirm={(message, onConfirm) =>
              setConfirmState({ message, onConfirm })
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'financeiro' && (
          <FinanceiroTab
            currentAdmin={currentAdmin}
            refreshTrigger={financeiroSyncTick}
            onSyncSuccess={updateTimestamp}
            onNotify={notify}
          />
        )}

        {activeTab === 'administrador' && (
          <AdministradorTab
            adminsList={adminsList}
            currentAdmin={currentAdmin}
            trashItems={trashItems}
            onRestoreTrashItem={handleRestoreTrashItem}
            onDeleteTrashItem={handleDeleteTrashItem}
            onEmptyTrash={handleEmptyTrash}
            onSaveAdmins={handleSaveAdmins}
            onExportBackup={() => {
              const snapshot = {
                backupVersion: 1,
                exportedAt: new Date().toISOString(),
                data: {
                  mediaList: stateRef.current.mediaList,
                  acessosList: stateRef.current.acessosList,
                  senhasPessoaisList: stateRef.current.senhasPessoaisList,
                  devicesList: stateRef.current.devicesList,
                  comprasList: stateRef.current.comprasList,
                  comprasListaPadrao: stateRef.current.comprasListaPadrao,
                  tarefasList: stateRef.current.tarefasList,
                  tarefasListaPadrao: stateRef.current.tarefasListaPadrao,
                  saudeByUser: stateRef.current.saudeByUser,
                  notificationPrefs: stateRef.current.notificationPrefs,
                  houseNotes: stateRef.current.houseNotes,
                  weatherConfig: stateRef.current.weatherConfig,
                  tripsList: stateRef.current.tripsList,
                  travelModeActive: stateRef.current.travelModeActive,
                  travelChecklist: stateRef.current.travelChecklist,
                  importantDates: stateRef.current.importantDates,
                  trashItems: stateRef.current.trashItems,
                },
              };
              const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
                type: 'application/json',
              });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              const stamp = new Date().toISOString().slice(0, 10);
              link.href = url;
              link.download = `automacao-casa-backup-${stamp}.json`;
              document.body.appendChild(link);
              link.click();
              link.remove();
              URL.revokeObjectURL(url);
              notify('Backup exportado com sucesso!', 'success');
            }}
            onImportBackup={(rawJson) => {
              try {
                const parsed = JSON.parse(rawJson) as { data?: Record<string, unknown> };
                const d =
                  parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object'
                    ? parsed.data
                    : null;
                if (!d) {
                  notify('Formato de backup inválido.', 'error');
                  return;
                }
                const nextPayload: Parameters<typeof persistAll>[0] = {};
                if (Array.isArray(d.mediaList)) {
                  setMediaList(d.mediaList as MediaItem[]);
                  nextPayload.mediaList = d.mediaList as MediaItem[];
                }
                if (Array.isArray(d.acessosList)) {
                  setAcessosList(d.acessosList as AccessAccount[]);
                  nextPayload.acessosList = d.acessosList as AccessAccount[];
                }
                if (Array.isArray(d.senhasPessoaisList)) {
                  setSenhasPessoaisList(d.senhasPessoaisList as PersonalCredential[]);
                  nextPayload.senhasPessoaisList = d.senhasPessoaisList as PersonalCredential[];
                }
                if (Array.isArray(d.devicesList)) {
                  setDevices(d.devicesList as SmartDevice[]);
                  nextPayload.devicesList = d.devicesList as SmartDevice[];
                }
                if (Array.isArray(d.comprasList)) {
                  setComprasList(d.comprasList as ShoppingItem[]);
                  nextPayload.comprasList = d.comprasList as ShoppingItem[];
                }
                if (Array.isArray(d.comprasListaPadrao)) {
                  setListaPadrao(d.comprasListaPadrao as ShoppingItem[]);
                  nextPayload.comprasListaPadrao = d.comprasListaPadrao as ShoppingItem[];
                }
                if (Array.isArray(d.tarefasList)) {
                  setTarefasList(d.tarefasList as TaskItem[]);
                  nextPayload.tarefasList = d.tarefasList as TaskItem[];
                }
                if (Array.isArray(d.tarefasListaPadrao)) {
                  setTarefasListaPadrao(d.tarefasListaPadrao as TaskItem[]);
                  nextPayload.tarefasListaPadrao = d.tarefasListaPadrao as TaskItem[];
                }
                if (d.saudeByUser && typeof d.saudeByUser === 'object' && !Array.isArray(d.saudeByUser)) {
                  setSaudeByUser(d.saudeByUser as Record<string, HealthData>);
                  nextPayload.saudeByUser = d.saudeByUser as Record<string, HealthData>;
                }
                if (d.notificationPrefs && typeof d.notificationPrefs === 'object') {
                  const mergedPrefs: NotificationPrefs = {
                    ...DEFAULT_NOTIFICATION_PREFS,
                    ...(d.notificationPrefs as Partial<NotificationPrefs>),
                  };
                  setNotificationPrefs(mergedPrefs);
                  nextPayload.notificationPrefs = mergedPrefs;
                }
                if (Array.isArray(d.houseNotes)) {
                  setHouseNotes(d.houseNotes as HouseNote[]);
                  nextPayload.houseNotes = d.houseNotes as HouseNote[];
                }
                if (d.weatherConfig && typeof d.weatherConfig === 'object') {
                  setWeatherConfig(d.weatherConfig as WeatherConfig);
                  nextPayload.weatherConfig = d.weatherConfig as WeatherConfig;
                }
                if (Array.isArray(d.tripsList)) {
                  setTripsList(d.tripsList as TripItem[]);
                  nextPayload.tripsList = d.tripsList as TripItem[];
                }
                if (typeof d.travelModeActive === 'boolean') {
                  setTravelModeActive(d.travelModeActive);
                  nextPayload.travelModeActive = d.travelModeActive;
                }
                if (Array.isArray(d.travelChecklist)) {
                  setTravelChecklist(d.travelChecklist as TravelChecklistItem[]);
                  nextPayload.travelChecklist = d.travelChecklist as TravelChecklistItem[];
                }
                if (Array.isArray(d.importantDates)) {
                  setImportantDates(d.importantDates as ImportantDateItem[]);
                  nextPayload.importantDates = d.importantDates as ImportantDateItem[];
                }
                if (Array.isArray(d.trashItems)) {
                  setTrashItems(d.trashItems as TrashItem[]);
                  nextPayload.trashItems = d.trashItems as TrashItem[];
                }
                if (Object.keys(nextPayload).length === 0) {
                  notify('O arquivo não contém dados compatíveis para restaurar.', 'error');
                  return;
                }
                persistAll(nextPayload);
                notify('Backup restaurado com sucesso!', 'success');
              } catch {
                notify('Arquivo JSON inválido ou corrompido.', 'error');
              }
            }}
            onRequestConfirm={(message, onConfirm) =>
              setConfirmState({ message, onConfirm })
            }
            onNotify={notify}
          />
        )}
      </main>

      <PayBillModal
        target={homePayTarget}
        currentAdmin={currentAdmin}
        acessosList={acessosList}
        onClose={() => setHomePayTarget(null)}
        onSaveAcessos={handleSaveAcessos}
        onFinanceiroLaunched={() => setFinanceiroSyncTick((n) => n + 1)}
        onNotify={notify}
      />

      <AlertsModal
        isOpen={alertsModalOpen}
        prefs={notificationPrefs}
        activeAlerts={activeAlerts}
        onSavePrefs={handleSaveNotificationPrefs}
        onNavigateAlert={(tab, isProtected) => {
          if (isProtected) {
            handleRequestProtectedTab(tab);
          } else {
            setActiveTab(tab);
          }
        }}
        onClose={() => setAlertsModalOpen(false)}
        onNotify={notify}
      />

      <AuthModal
        isOpen={pendingProtectedTab !== null}
        pendingTab={pendingProtectedTab}
        onClose={() => {
          setPendingProtectedTab(null);
          setPendingAction(null);
          if (pendingProtectedTab !== 'home') {
            setActiveTab('home');
          }
        }}
        onAuthenticate={handleAuthenticate}
      />

      {/* MODAL DE CONFIRMAÇÃO */}
      {confirmState && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-sm rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5 max-h-[92dvh] overflow-y-auto">
            <h3 className="text-lg font-bold text-white">Confirmar Ação</h3>
            <p className="text-sm text-slate-300">{confirmState.message}</p>
            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  fn();
                }}
                className="bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOASTS */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 space-y-2 sm:max-w-xs">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-3 rounded-xl border text-xs font-semibold shadow-xl backdrop-blur-md flex items-center justify-between gap-3 ${
                t.variant === 'error'
                  ? 'bg-rose-950/90 border-rose-700 text-rose-200'
                  : t.variant === 'success'
                    ? 'bg-emerald-950/90 border-emerald-700 text-emerald-200'
                    : 'bg-slate-900/95 border-slate-700 text-slate-200'
              }`}
            >
              <span className="min-w-0">{t.text}</span>
              {t.onUndo && (
                <button
                  type="button"
                  onClick={() => {
                    t.onUndo?.();
                    setToasts((prev) => prev.filter((item) => item.id !== t.id));
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold shrink-0 cursor-pointer transition"
                >
                  {t.undoLabel || 'Desfazer'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
