import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Camera,
  Clock,
  Cpu,
  ExternalLink,
  Gamepad2,
  Globe,
  Lightbulb,
  Pencil,
  Play,
  Plug,
  Plus,
  Radio,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import {
  buildLocalIpPanelHref,
  getPresetCommands,
  sanitizeDevicePath,
  triggerLocalDeviceByIp,
  validateLocalIpInput,
} from '../utils/localNetwork';
import type { DeviceCategory, DeviceIpProfile, SmartDevice } from '../types';

export interface AutomacaoNavigationTarget {
  category: DeviceCategory;
  deviceId?: string;
  nonce: number;
}

interface CategoryConfig {
  id: DeviceCategory;
  label: string;
  subtitle: string;
  placeholder: string;
  descPlaceholder: string;
  accentText: string;
  accentBox: string;
  hoverBorder: string;
  barBg: string;
  btnBg: string;
  icon: React.ReactNode;
  quickPresets: { nome: string; comodo: string; descricao: string }[];
}

export const DEVICE_CATEGORIES: CategoryConfig[] = [
  {
    id: 'luzes',
    label: 'Luzes',
    subtitle: 'Quarto Hiam, Quarto Principal, Quarto Visita, Cozinha, Varanda e mais',
    placeholder: 'Ex: Luz Quarto Hiam, Luz Varanda...',
    descPlaceholder: 'Ex: Lâmpada Inteligente Wi-Fi / Interruptor Smart',
    accentText: 'text-amber-400',
    accentBox: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
    hoverBorder: 'hover:border-amber-500/50',
    barBg: 'bg-amber-400',
    btnBg: 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/20',
    icon: <Lightbulb className="w-6 h-6" />,
    quickPresets: [
      { nome: 'Luz Quarto Hiam', comodo: 'Quarto Hiam', descricao: 'Iluminação Quarto Hiam' },
      { nome: 'Luz Quarto Principal', comodo: 'Quarto Principal', descricao: 'Iluminação Quarto Principal' },
      { nome: 'Luz Quarto Visita', comodo: 'Quarto Visita', descricao: 'Iluminação Quarto Visita' },
      { nome: 'Luz Cozinha', comodo: 'Cozinha', descricao: 'Iluminação Cozinha' },
      { nome: 'Luz Varanda', comodo: 'Varanda', descricao: 'Iluminação Varanda' },
    ],
  },
  {
    id: 'tomadas',
    label: 'Tomadas',
    subtitle: 'Tomadas inteligentes e medição de energia',
    placeholder: 'Ex: Tomada TV Sala, Tomada Cafeteira...',
    descPlaceholder: 'Ex: Tomada Smart Wi-Fi 16A',
    accentText: 'text-emerald-400',
    accentBox: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
    hoverBorder: 'hover:border-emerald-500/50',
    barBg: 'bg-emerald-400',
    btnBg: 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20',
    icon: <Plug className="w-6 h-6" />,
    quickPresets: [
      { nome: 'Tomada Sala', comodo: 'Sala', descricao: 'Tomada Inteligente Wi-Fi' },
      { nome: 'Tomada Cozinha', comodo: 'Cozinha', descricao: 'Tomada Inteligente Cozinha' },
      { nome: 'Tomada Quarto Hiam', comodo: 'Quarto Hiam', descricao: 'Tomada Inteligente Quarto Hiam' },
    ],
  },
  {
    id: 'cameras',
    label: 'Câmeras',
    subtitle: 'Monitoramento interno e externo da residência',
    placeholder: 'Ex: Câmera Garagem, Câmera Entrada...',
    descPlaceholder: 'Ex: Câmera Wi-Fi Full HD Visão Noturna',
    accentText: 'text-cyan-400',
    accentBox: 'bg-cyan-500/15 border-cyan-500/30 text-cyan-400',
    hoverBorder: 'hover:border-cyan-500/50',
    barBg: 'bg-cyan-400',
    btnBg: 'bg-cyan-600 hover:bg-cyan-500 shadow-cyan-600/20',
    icon: <Camera className="w-6 h-6" />,
    quickPresets: [
      { nome: 'Câmera Entrada', comodo: 'Entrada', descricao: 'Câmera Externa Wi-Fi' },
      { nome: 'Câmera Garagem', comodo: 'Garagem', descricao: 'Câmera Monitoramento Garagem' },
      { nome: 'Câmera Varanda', comodo: 'Varanda', descricao: 'Câmera Varanda' },
    ],
  },
  {
    id: 'sensor_ir',
    label: 'Sensor Infravermelho',
    subtitle: 'Sensores de presença, movimento e emissores IR',
    placeholder: 'Ex: Sensor IR Sala, Sensor Presença Corredor...',
    descPlaceholder: 'Ex: Sensor Infravermelho / Presença Zigbee',
    accentText: 'text-rose-400',
    accentBox: 'bg-rose-500/15 border-rose-500/30 text-rose-400',
    hoverBorder: 'hover:border-rose-500/50',
    barBg: 'bg-rose-400',
    btnBg: 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/20',
    icon: <Radio className="w-6 h-6" />,
    quickPresets: [
      { nome: 'Sensor Infravermelho Sala', comodo: 'Sala', descricao: 'Emissor / Sensor IR Sala' },
      { nome: 'Sensor Infravermelho Quarto Principal', comodo: 'Quarto Principal', descricao: 'Sensor IR Quarto Principal' },
    ],
  },
  {
    id: 'robo_aspirador',
    label: 'Robô Aspirador',
    subtitle: 'Limpeza automatizada e retorno à base',
    placeholder: 'Ex: Robô Aspirador Sala...',
    descPlaceholder: 'Ex: Robô Aspirador Mapeamento Laser',
    accentText: 'text-purple-400',
    accentBox: 'bg-purple-500/15 border-purple-500/30 text-purple-400',
    hoverBorder: 'hover:border-purple-500/50',
    barBg: 'bg-purple-400',
    btnBg: 'bg-purple-600 hover:bg-purple-500 shadow-purple-600/20',
    icon: <Bot className="w-6 h-6" />,
    quickPresets: [
      { nome: 'Robô Aspirador', comodo: 'Casa Geral', descricao: 'Aspirador Inteligente Automático' },
    ],
  },
  {
    id: 'controles',
    label: 'Controles',
    subtitle: 'Controles de TV, ar-condicionado e receptores',
    placeholder: 'Ex: Controle TV Sala, Controle Ar Quarto...',
    descPlaceholder: 'Ex: Controle Remoto Universal Smart',
    accentText: 'text-indigo-400',
    accentBox: 'bg-indigo-500/15 border-indigo-500/30 text-indigo-400',
    hoverBorder: 'hover:border-indigo-500/50',
    barBg: 'bg-indigo-400',
    btnBg: 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/20',
    icon: <Gamepad2 className="w-6 h-6" />,
    quickPresets: [
      { nome: 'Controle TV Sala', comodo: 'Sala', descricao: 'Controle Remoto Smart TV' },
      { nome: 'Controle Ar-Condicionado', comodo: 'Quarto Principal', descricao: 'Controle Ar-Condicionado Split' },
    ],
  },
  {
    id: 'outros',
    label: 'Entre Outros',
    subtitle: 'Portão eletrônico, fechaduras e demais dispositivos',
    placeholder: 'Ex: Portão Eletrônico, Fechadura Digital...',
    descPlaceholder: 'Ex: Dispositivo Smart Wi-Fi / Zigbee',
    accentText: 'text-blue-400',
    accentBox: 'bg-blue-500/15 border-blue-500/30 text-blue-400',
    hoverBorder: 'hover:border-blue-500/50',
    barBg: 'bg-blue-400',
    btnBg: 'bg-blue-600 hover:bg-blue-500 shadow-blue-600/20',
    icon: <Cpu className="w-6 h-6" />,
    quickPresets: [
      { nome: 'Portão Eletrônico', comodo: 'Garagem', descricao: 'Acionamento Smart Portão' },
      { nome: 'Fechadura Digital', comodo: 'Entrada', descricao: 'Fechadura Biométrica Wi-Fi' },
    ],
  },
];

export function inferDeviceCategory(device: SmartDevice): DeviceCategory {
  if (device.categoria) return device.categoria;
  const text = `${device.nome} ${device.descricao}`.toLowerCase();
  if (text.includes('tomada') || text.includes('plug')) return 'tomadas';
  if (text.includes('câmera') || text.includes('camera') || text.includes('cam ')) return 'cameras';
  if (text.includes('infravermelho') || text.includes('sensor')) return 'sensor_ir';
  if (text.includes('robô') || text.includes('robo') || text.includes('aspirador')) return 'robo_aspirador';
  if (text.includes('controle') || text.includes('remoto')) return 'controles';
  if (
    text.includes('luz') ||
    text.includes('lâmpada') ||
    text.includes('lampada') ||
    text.includes('ilumina') ||
    text.includes('led')
  ) {
    return 'luzes';
  }
  return 'outros';
}

interface AutomacaoTabProps {
  devices: SmartDevice[];
  navigationTarget?: AutomacaoNavigationTarget | null;
  onToggleDevice: (id: string) => void;
  onSaveDevices: (next: SmartDevice[]) => void;
  onRequestConfirm: (message: string, onConfirm: () => void) => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

export const AutomacaoTab: React.FC<AutomacaoTabProps> = ({
  devices,
  navigationTarget,
  onToggleDevice,
  onSaveDevices,
  onRequestConfirm,
  onNotify,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<DeviceCategory | null>(() =>
    navigationTarget ? navigationTarget.category : null
  );
  const [highlightedDeviceId, setHighlightedDeviceId] = useState<string | null>(
    () => navigationTarget?.deviceId ?? null
  );
  const [roomFilter, setRoomFilter] = useState('Todos');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [comodo, setComodo] = useState('Sala');
  const [categoria, setCategoria] = useState<DeviceCategory>('luzes');
  const [ipLocal, setIpLocal] = useState('');
  const [ipProfile, setIpProfile] = useState<DeviceIpProfile>('tasmota');
  const [comandoLigar, setComandoLigar] = useState('/cm?cmnd=Power%20On');
  const [comandoDesligar, setComandoDesligar] = useState('/cm?cmnd=Power%20Off');
  const [testingIp, setTestingIp] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');

  useEffect(() => {
    if (!navigationTarget) return;
    setRoomFilter('Todos');
    setSelectedCategory(navigationTarget.category);
    setHighlightedDeviceId(navigationTarget.deviceId ?? null);

    if (navigationTarget.deviceId) {
      const targetId = navigationTarget.deviceId;
      const t = setTimeout(() => {
        const el = document.querySelector(`[data-device-id="${targetId}"]`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 80);
      return () => clearTimeout(t);
    }
  }, [navigationTarget]);

  const devicesByCategory = useMemo(() => {
    const map: Record<DeviceCategory, SmartDevice[]> = {
      luzes: [],
      tomadas: [],
      cameras: [],
      sensor_ir: [],
      robo_aspirador: [],
      controles: [],
      outros: [],
    };
    for (const dev of devices) {
      const cat = inferDeviceCategory(dev);
      map[cat].push(dev);
    }
    return map;
  }, [devices]);

  const activeCategoryConfig = useMemo(
    () => DEVICE_CATEGORIES.find((c) => c.id === selectedCategory) || null,
    [selectedCategory]
  );

  const categoryDevices = useMemo(() => {
    if (!selectedCategory) return [];
    return devicesByCategory[selectedCategory] || [];
  }, [devicesByCategory, selectedCategory]);

  const rooms = useMemo(() => {
    const set = new Set<string>(['Todos']);
    categoryDevices.forEach((d) => set.add(d.comodo?.trim() || 'Geral'));
    return Array.from(set);
  }, [categoryDevices]);

  const filteredDevices = useMemo(() => {
    if (roomFilter === 'Todos') return categoryDevices;
    return categoryDevices.filter((d) => (d.comodo?.trim() || 'Geral') === roomFilter);
  }, [categoryDevices, roomFilter]);

  const openCategoryView = (catId: DeviceCategory) => {
    setRoomFilter('Todos');
    setHighlightedDeviceId(null);
    setSelectedCategory(catId);
  };

  const openAdd = (defaultCat?: DeviceCategory) => {
    setEditingId(null);
    setNome('');
    setDescricao('');
    setComodo('Sala');
    setCategoria(defaultCat || selectedCategory || 'luzes');
    setIpLocal('');
    setIpProfile('tasmota');
    const preset = getPresetCommands('tasmota');
    setComandoLigar(preset.ligar);
    setComandoDesligar(preset.desligar);
    setWebhookUrl('');
    setScheduleTime('');
    setModalOpen(true);
  };

  const openEdit = (dev: SmartDevice) => {
    const profile: DeviceIpProfile = dev.ipProfile || 'tasmota';
    const preset = getPresetCommands(profile);
    setEditingId(dev.id);
    setNome(dev.nome);
    setDescricao(dev.descricao);
    setComodo(dev.comodo || 'Geral');
    setCategoria(inferDeviceCategory(dev));
    setIpLocal(dev.ipLocal || '');
    setIpProfile(profile);
    setComandoLigar(dev.comandoLigar ?? preset.ligar);
    setComandoDesligar(dev.comandoDesligar ?? preset.desligar);
    setWebhookUrl(dev.webhookUrl || '');
    setScheduleTime(dev.scheduleTime || '');
    setModalOpen(true);
  };

  const handleDelete = (dev: SmartDevice) => {
    onRequestConfirm(`Deseja excluir o dispositivo "${dev.nome}"?`, () => {
      onSaveDevices(devices.filter((d) => d.id !== dev.id));
      onNotify(`Dispositivo "${dev.nome}" removido.`, 'info');
    });
  };

  const handleAddQuickPreset = (
    catId: DeviceCategory,
    preset: { nome: string; comodo: string; descricao: string }
  ) => {
    const exists = devices.some(
      (d) =>
        inferDeviceCategory(d) === catId &&
        d.nome.trim().toLowerCase() === preset.nome.trim().toLowerCase()
    );
    if (exists) {
      onNotify(`"${preset.nome}" já está cadastrado.`, 'info');
      return;
    }
    const created: SmartDevice = {
      id: `dev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      nome: preset.nome,
      descricao: preset.descricao,
      comodo: preset.comodo,
      categoria: catId,
      ativo: false,
    };
    onSaveDevices([...devices, created]);
    onNotify(`"${preset.nome}" adicionado e sincronizado!`, 'success');
  };

  const handleIpProfileChange = (nextProfile: DeviceIpProfile) => {
    setIpProfile(nextProfile);
    const preset = getPresetCommands(nextProfile);
    setComandoLigar(preset.ligar);
    setComandoDesligar(preset.desligar);
  };

  const handleTestLocalIp = async () => {
    const validIp = validateLocalIpInput(ipLocal);
    if (!validIp) {
      onNotify('Informe um IP local válido (ex: 192.168.1.50).', 'error');
      return;
    }
    setTestingIp(true);
    const fakeDevice: SmartDevice = {
      id: editingId || 'test-ip',
      nome: nome.trim() || 'Dispositivo',
      descricao: descricao.trim() || '',
      ipLocal: validIp,
      ipProfile,
      comandoLigar: sanitizeDevicePath(comandoLigar),
      comandoDesligar: sanitizeDevicePath(comandoDesligar),
      ativo: false,
    };
    const res = await triggerLocalDeviceByIp(fakeDevice, true);
    setTestingIp(false);
    if (!res.attempted) {
      onNotify('Selecione um modelo com comando HTTP para testar o acionamento.', 'info');
    } else if (res.ok) {
      onNotify(res.message, 'success');
    } else {
      onNotify(res.message, 'info');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = webhookUrl.trim();
    if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
      onNotify('A URL do Webhook deve começar com http:// ou https://.', 'error');
      return;
    }

    const rawIp = ipLocal.trim();
    const validIp = rawIp ? validateLocalIpInput(rawIp) || undefined : undefined;
    if (rawIp && !validIp) {
      onNotify('IP na rede local inválido. Use formato IPv4 (ex: 192.168.1.50).', 'error');
      return;
    }

    const cleanLigar =
      validIp && ipProfile !== 'info_only' ? sanitizeDevicePath(comandoLigar) : undefined;
    const cleanDesligar =
      validIp && ipProfile !== 'info_only' ? sanitizeDevicePath(comandoDesligar) : undefined;

    if (editingId) {
      const updated = devices.map((d) =>
        d.id === editingId
          ? {
              ...d,
              nome: nome.trim(),
              descricao: descricao.trim(),
              comodo: comodo.trim() || 'Geral',
              categoria,
              ipLocal: validIp,
              ipProfile: validIp ? ipProfile : undefined,
              comandoLigar: cleanLigar || undefined,
              comandoDesligar: cleanDesligar || undefined,
              webhookUrl: cleanUrl || undefined,
              scheduleTime: scheduleTime.trim() || undefined,
            }
          : d
      );
      onSaveDevices(updated);
      onNotify('Dispositivo atualizado e sincronizado!', 'success');
    } else {
      const created: SmartDevice = {
        id: `dev-${Date.now()}`,
        nome: nome.trim(),
        descricao: descricao.trim(),
        comodo: comodo.trim() || 'Geral',
        categoria,
        ipLocal: validIp,
        ipProfile: validIp ? ipProfile : undefined,
        comandoLigar: cleanLigar || undefined,
        comandoDesligar: cleanDesligar || undefined,
        webhookUrl: cleanUrl || undefined,
        scheduleTime: scheduleTime.trim() || undefined,
        ativo: false,
      };
      onSaveDevices([...devices, created]);
      onNotify('Dispositivo adicionado e sincronizado na nuvem!', 'success');
    }

    setModalOpen(false);
  };

  return (
    <section className="space-y-8">
      {!activeCategoryConfig ? (
        <>
          <header className="bg-slate-900/60 border border-slate-800/60 p-4 sm:p-6 rounded-2xl backdrop-blur-md shadow-xl flex flex-wrap justify-between items-center gap-4">
            <div className="min-w-0">
              <span className="text-[11px] sm:text-xs uppercase tracking-widest text-blue-400 font-bold">
                Dispositivos Inteligentes · Sincronizado na Nuvem
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">Painel de Automação</h2>
            </div>

            <button
              type="button"
              onClick={() => openAdd('luzes')}
              className="bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl transition shadow-lg shadow-blue-600/20 flex items-center space-x-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar Dispositivo</span>
            </button>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
            {DEVICE_CATEGORIES.map((cat) => {
              const list = devicesByCategory[cat.id];
              const activeCount = list.filter((d) => d.ativo).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => openCategoryView(cat.id)}
                  className={`group text-left cursor-pointer bg-slate-900/90 border border-slate-800 ${cat.hoverBorder} rounded-2xl overflow-hidden transition-all duration-200 shadow-xl hover:-translate-y-1 flex flex-col justify-between`}
                >
                  <div className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`w-12 h-12 rounded-xl border flex items-center justify-center group-hover:scale-110 transition-transform ${cat.accentBox}`}
                      >
                        {cat.icon}
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-mono font-semibold text-slate-300 block">
                          {list.length} {list.length === 1 ? 'item' : 'itens'}
                        </span>
                        <span
                          className={`text-[11px] font-semibold ${
                            activeCount > 0 ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        >
                          {activeCount} ligado{activeCount === 1 ? '' : 's'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-xl font-bold text-white mb-1">{cat.label}</h3>
                      <p className="text-xs text-slate-400 leading-relaxed">{cat.subtitle}</p>
                    </div>
                  </div>
                  <div className={`h-1 w-full ${cat.barBg}`} />
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <header className="bg-slate-900/60 border border-slate-800/60 p-4 sm:p-6 rounded-2xl backdrop-blur-md shadow-xl flex flex-wrap justify-between items-center gap-4">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(null);
                  setRoomFilter('Todos');
                  setHighlightedDeviceId(null);
                }}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-3.5 sm:px-4 py-2 rounded-xl border border-slate-700 transition flex items-center space-x-2 cursor-pointer whitespace-nowrap text-xs sm:text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Voltar</span>
              </button>
              <div className="min-w-0">
                <span
                  className={`text-[11px] sm:text-xs uppercase tracking-widest font-bold ${activeCategoryConfig.accentText}`}
                >
                  Automação Residencial
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1 truncate">
                  {activeCategoryConfig.label}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openAdd(activeCategoryConfig.id)}
              className={`${activeCategoryConfig.btnBg} text-white text-xs sm:text-sm font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl transition shadow-lg flex items-center space-x-2 cursor-pointer whitespace-nowrap shrink-0`}
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar em {activeCategoryConfig.label}</span>
            </button>
          </header>

          {rooms.length > 2 && (
            <div className="flex flex-wrap items-center gap-2">
              {rooms.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoomFilter(r)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    roomFilter === r
                      ? 'bg-blue-600 border-blue-500 text-white shadow-md'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          )}

          {filteredDevices.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center space-y-4">
              <div className="inline-flex p-3 rounded-2xl border bg-slate-950 border-slate-800 text-slate-400">
                {activeCategoryConfig.icon}
              </div>
              <div>
                <p className="text-base font-semibold text-white">
                  Nenhum dispositivo cadastrado em {activeCategoryConfig.label}.
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Adicione um novo dispositivo ou use os atalhos rápidos abaixo:
                </p>
              </div>
              {activeCategoryConfig.quickPresets.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {activeCategoryConfig.quickPresets.map((preset) => (
                    <button
                      key={preset.nome}
                      type="button"
                      onClick={() => handleAddQuickPreset(activeCategoryConfig.id, preset)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{preset.nome}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
              {filteredDevices.map((device) => (
                <div
                  key={device.id}
                  data-device-id={device.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={device.ativo}
                  onClick={() => onToggleDevice(device.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onToggleDevice(device.id);
                    }
                  }}
                  className={`bg-slate-900/80 border p-4 sm:p-6 rounded-2xl flex flex-col justify-between space-y-5 transition-all cursor-pointer select-none hover:-translate-y-0.5 ${
                    highlightedDeviceId === device.id
                      ? 'border-blue-500 ring-2 ring-blue-500/40'
                      : device.ativo
                        ? `border-emerald-500/40 ${activeCategoryConfig.hoverBorder} shadow-lg shadow-emerald-950/20`
                        : `border-slate-800 ${activeCategoryConfig.hoverBorder}`
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div
                      className={`p-3 rounded-xl transition-colors ${
                        device.ativo
                          ? activeCategoryConfig.accentBox
                          : 'bg-slate-800 text-slate-500 border border-slate-700/50'
                      }`}
                    >
                      {activeCategoryConfig.icon}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                          device.ativo
                            ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
                            : 'text-slate-400 bg-slate-800/80 border-slate-700/60'
                        }`}
                      >
                        {device.ativo ? 'Ligado' : 'Desligado'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEdit(device);
                        }}
                        className="p-1.5 text-slate-400 hover:text-amber-400 cursor-pointer"
                        title="Editar dispositivo"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(device);
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                        title="Excluir dispositivo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-white text-lg truncate">{device.nome}</h3>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-800 text-blue-300 border border-slate-700 shrink-0">
                        {device.comodo || 'Geral'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{device.descricao}</p>

                    {(device.ipLocal || device.webhookUrl || device.scheduleTime) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-800/80 text-[11px] text-slate-400">
                        <div className="flex flex-wrap items-center gap-2">
                          {device.ipLocal && (
                            <span className="inline-flex items-center gap-1 text-blue-300 font-mono bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded-md">
                              <Wifi className="w-3 h-3" />
                              <span>IP: {device.ipLocal}</span>
                            </span>
                          )}
                          {device.scheduleTime && (
                            <span className="inline-flex items-center gap-1 text-cyan-400">
                              <Clock className="w-3 h-3" />
                              <span>Rotina: {device.scheduleTime}</span>
                            </span>
                          )}
                          {device.webhookUrl && (
                            <span className="inline-flex items-center gap-1 text-emerald-400">
                              <Globe className="w-3 h-3" />
                              <span>Webhook</span>
                            </span>
                          )}
                        </div>
                        {buildLocalIpPanelHref(device.ipLocal) && (
                          <a
                            href={buildLocalIpPanelHref(device.ipLocal)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-semibold"
                            title="Abrir interface web do dispositivo na rede local"
                          >
                            <span>Painel IP</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-lg rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5 max-h-[92dvh] overflow-y-auto my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h3 className="text-lg font-bold text-white">
                {editingId ? 'Editar Dispositivo' : 'Novo Dispositivo Inteligente'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Categoria
                </label>
                <select
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value as DeviceCategory)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                >
                  {DEVICE_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Nome / Identificação do Dispositivo
                </label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder={
                    DEVICE_CATEGORIES.find((c) => c.id === categoria)?.placeholder ||
                    'Ex: Luz Quarto Hiam...'
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Cômodo
                  </label>
                  <input
                    type="text"
                    required
                    value={comodo}
                    onChange={(e) => setComodo(e.target.value)}
                    placeholder="Quarto Hiam, Cozinha..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Horário Rotina (Opcional)
                  </label>
                  <input
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Descrição
                </label>
                <input
                  type="text"
                  required
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder={
                    DEVICE_CATEGORIES.find((c) => c.id === categoria)?.descPlaceholder ||
                    'Ex: Lâmpada Inteligente Wi-Fi'
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-400 flex items-center gap-1.5">
                    <Wifi className="w-3.5 h-3.5" />
                    <span>Rede Local (IP do Aparelho)</span>
                  </span>
                  {ipLocal.trim() && ipProfile !== 'info_only' && (
                    <button
                      type="button"
                      disabled={testingIp}
                      onClick={() => void handleTestLocalIp()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-300 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <Play className="w-3 h-3" />
                      <span>{testingIp ? 'Testando...' : 'Testar IP'}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      IP na Rede (Opcional)
                    </label>
                    <input
                      type="text"
                      value={ipLocal}
                      onChange={(e) => setIpLocal(e.target.value)}
                      placeholder="Ex: 192.168.1.50"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-white text-sm font-mono focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Modelo / Protocolo
                    </label>
                    <select
                      value={ipProfile}
                      onChange={(e) => handleIpProfileChange(e.target.value as DeviceIpProfile)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-blue-500"
                    >
                      <option value="tasmota">Tasmota (Wi-Fi)</option>
                      <option value="shelly">Shelly (Gen1/Gen2)</option>
                      <option value="esphome">ESPHome</option>
                      <option value="custom">Personalizado (HTTP)</option>
                      <option value="info_only">Apenas Identificação / Painel</option>
                    </select>
                  </div>
                </div>

                {ipLocal.trim() && ipProfile !== 'info_only' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                        Caminho Ligar
                      </label>
                      <input
                        type="text"
                        value={comandoLigar}
                        onChange={(e) => setComandoLigar(e.target.value)}
                        placeholder="/cm?cmnd=Power%20On"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                        Caminho Desligar
                      </label>
                      <input
                        type="text"
                        value={comandoDesligar}
                        onChange={(e) => setComandoDesligar(e.target.value)}
                        placeholder="/cm?cmnd=Power%20Off"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs font-mono focus:outline-none focus:border-rose-500"
                      />
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Funciona quando este dispositivo e o aparelho estão na mesma rede Wi-Fi. Se o navegador bloquear HTTP local em HTTPS, libere conteúdo inseguro para o site ou use Webhook HTTPS (Home Assistant / Túnel).
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Webhook URL (Home Assistant / IFTTT — Opcional)
                </label>
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://seu-webhook.exemplo.com/toggle"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-5 py-2.5 rounded-xl cursor-pointer"
                >
                  Salvar Dispositivo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
