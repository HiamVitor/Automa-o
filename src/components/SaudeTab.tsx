import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Calendar,
  Check,
  Clock,
  Download,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  HeartPulse,
  Moon,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Ruler,
  Scale,
  Search,
  Settings2,
  Timer,
  Trash2,
  TrendingUp,
  Trophy,
  Upload,
  Utensils,
  Watch,
  X,
} from 'lucide-react';
import { DAYS_OF_WEEK } from '../data/defaultSaude';
import type {
  AdminUser,
  ExerciseGroup,
  HealthBodyMeasurement,
  HealthDailyNutritionLog,
  HealthData,
  HealthExercise,
  HealthLoadEntry,
  HealthMealEntry,
  HealthSmartwatchLog,
  HealthSport,
  MealType,
} from '../types';

type SaudeSection =
  | 'geral'
  | 'nutricao'
  | 'medidas'
  | 'exercicios'
  | 'esportes'
  | 'smartwatch';

type ChartMetric = 'passos' | 'calorias' | 'sono' | 'batimentos';
type LongTermPeriod = 'mensal' | 'anual';
type LongTermMetric =
  | 'peso'
  | 'cintura'
  | 'braco'
  | 'perna'
  | 'gordura'
  | 'passos'
  | 'calorias';

interface SaudeTabProps {
  saudeData: HealthData;
  currentAdmin: AdminUser | null;
  onSaveSaude: (next: HealthData) => void;
  onRequestConfirm: (message: string, onConfirm: () => void) => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

const EXERCISE_GROUPS: { id: ExerciseGroup; label: string }[] = [
  { id: 'musculacao', label: 'Musculação' },
  { id: 'cardio', label: 'Cardio' },
  { id: 'core', label: 'Core / Abdômen' },
  { id: 'mobilidade', label: 'Mobilidade / Alongamento' },
  { id: 'funcional', label: 'Funcional' },
];

const GROUP_LABEL_MAP: Record<ExerciseGroup, string> = {
  musculacao: 'Musculação',
  cardio: 'Cardio',
  core: 'Core / Abdômen',
  mobilidade: 'Mobilidade',
  funcional: 'Funcional',
};

const INTENSITY_LABEL_MAP: Record<HealthSport['intensidade'], string> = {
  leve: 'Leve',
  moderada: 'Moderada',
  alta: 'Alta',
};

const MEAL_TYPE_LABELS: Record<MealType, string> = {
  cafe: 'Café da Manhã',
  almoco: 'Almoço',
  jantar: 'Jantar',
  lanche: 'Lanche',
};

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getNowTimeHm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function getTodayWeekDayPt(): string {
  const map = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  return map[new Date().getDay()] || 'Seg';
}

function formatDatePt(iso: string): string {
  if (!iso) return iso;
  if (/^\d{4}-\d{2}$/.test(iso)) {
    const [y, m] = iso.split('-');
    return `${m}/${y}`;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function formatMinutesToHhMm(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function formatSecondsToMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function classifyBmi(bmi: number): { label: string; colorClass: string } {
  if (bmi <= 0 || Number.isNaN(bmi)) {
    return { label: 'Informe altura e peso', colorClass: 'text-slate-400' };
  }
  if (bmi < 18.5) return { label: 'Abaixo do peso', colorClass: 'text-amber-400' };
  if (bmi < 25) return { label: 'Peso normal', colorClass: 'text-emerald-400' };
  if (bmi < 30) return { label: 'Sobrepeso', colorClass: 'text-amber-400' };
  if (bmi < 35) return { label: 'Obesidade Grau I', colorClass: 'text-rose-400' };
  if (bmi < 40) return { label: 'Obesidade Grau II', colorClass: 'text-rose-400' };
  return { label: 'Obesidade Grau III', colorClass: 'text-rose-400' };
}

function classifyHeartRateZone(
  bpm: number,
  maxHr: number
): { label: string; colorClass: string } {
  if (bpm <= 0 || maxHr <= 0) {
    return { label: 'Sem leitura', colorClass: 'text-slate-400' };
  }
  const pct = (bpm / maxHr) * 100;
  if (pct < 50) return { label: 'Repouso / Recuperação', colorClass: 'text-cyan-400' };
  if (pct < 65) return { label: 'Zona Leve / Queima Base', colorClass: 'text-emerald-400' };
  if (pct < 80) return { label: 'Zona Aeróbica Ideal', colorClass: 'text-emerald-400' };
  if (pct < 90) return { label: 'Zona Limiar Intensa', colorClass: 'text-amber-400' };
  return { label: 'Esforço Máximo', colorClass: 'text-rose-400' };
}

function playTimerChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.16);
      gain.gain.setValueAtTime(0.08, now + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.16);
      osc.stop(now + i * 0.16 + 0.36);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

export const SaudeTab: React.FC<SaudeTabProps> = ({
  saudeData,
  currentAdmin,
  onSaveSaude,
  onRequestConfirm,
  onNotify,
}) => {
  const [section, setSection] = useState<SaudeSection>('geral');
  const [chartMetric, setChartMetric] = useState<ChartMetric>('passos');

  const todayIso = getTodayIso();
  const metaAguaMl = saudeData.metaAguaMl ?? 2500;
  const tamanhoCopoMl = saudeData.tamanhoCopoMl ?? 250;
  const metaCaloriasIngeridas = saudeData.metaCaloriasIngeridas ?? 2100;
  const medidasHistorico = saudeData.medidasHistorico ?? [];
  const nutricaoHistorico = saudeData.nutricaoHistorico ?? [];

  // Nutrition & Hydration state
  const [nutriDate, setNutriDate] = useState<string>(todayIso);
  const [customWaterInput, setCustomWaterInput] = useState('');
  const [mealNome, setMealNome] = useState('');
  const [mealTipo, setMealTipo] = useState<MealType>('almoco');
  const [mealCalorias, setMealCalorias] = useState('');
  const [mealProteina, setMealProteina] = useState('');
  const [mealHorario, setMealHorario] = useState(getNowTimeHm);

  // Body Measurements & Long-term chart state
  const [longTermPeriod, setLongTermPeriod] = useState<LongTermPeriod>('mensal');
  const [longTermMetric, setLongTermMetric] = useState<LongTermMetric>('peso');
  const [medidaModalOpen, setMedidaModalOpen] = useState(false);
  const [medidaForm, setMedidaForm] = useState({
    data: todayIso,
    pesoKg: String(saudeData.pesoAtual),
    cinturaCm: '',
    bracoCm: '',
    pernaCm: '',
    gorduraPct: '',
    nota: '',
  });

  // Exercise filters, quick add, Rest Timer & Load Progression
  const [exSearch, setExSearch] = useState('');
  const [exGroupFilter, setExGroupFilter] = useState<ExerciseGroup | 'todos'>('todos');
  const [exStatusFilter, setExStatusFilter] = useState<'todos' | 'pendentes' | 'concluidos'>(
    'todos'
  );
  const [exDayFilter, setExDayFilter] = useState<string>('todos');
  const [quickExNome, setQuickExNome] = useState('');
  const [quickExGrupo, setQuickExGrupo] = useState<ExerciseGroup>('musculacao');
  const [quickExSeries, setQuickExSeries] = useState('3x12');
  const [quickExCarga, setQuickExCarga] = useState('');

  // Rest Timer (30s / 60s / 90s / 120s)
  const [timerPresetSec, setTimerPresetSec] = useState<number>(60);
  const [timerRemainingSec, setTimerRemainingSec] = useState<number>(60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [timerExerciseLabel, setTimerExerciseLabel] = useState<string>('');

  // Load Progression Modal
  const [loadModalExId, setLoadModalExId] = useState<number | null>(null);
  const [loadForm, setLoadForm] = useState({
    data: todayIso,
    cargaKg: '',
    reps: '3x12',
    nota: '',
  });

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setTimerRunning(false);
          playTimerChime();
          onNotify(
            timerExerciseLabel
              ? `Descanso concluído para "${timerExerciseLabel}"! Próxima série!`
              : 'Tempo de descanso finalizado! Próxima série!',
            'success'
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerExerciseLabel, onNotify]);

  const startRestTimer = (seconds: number, exerciseName?: string) => {
    setTimerPresetSec(seconds);
    setTimerRemainingSec(seconds);
    setTimerExerciseLabel(exerciseName || '');
    setTimerRunning(true);
  };

  // Smartwatch daily editor state
  const latestWatchLog = useMemo(() => {
    if (saudeData.smartwatchLogs.length === 0) return null;
    const sorted = [...saudeData.smartwatchLogs].sort((a, b) => b.data.localeCompare(a.data));
    return sorted[0];
  }, [saudeData.smartwatchLogs]);

  const [watchDate, setWatchDate] = useState<string>(todayIso);
  const initialWatchForToday = useMemo(() => {
    return (
      saudeData.smartwatchLogs.find((l) => l.data === watchDate) ||
      latestWatchLog || {
        id: 0,
        data: watchDate,
        relogioModelo: saudeData.relogioNome || 'Smartwatch',
        batimentosMedio: 72,
        batimentosRepouso: 60,
        passos: 0,
        caloriasPerdidas: 0,
        sonoMinutos: 420,
        observacoes: '',
      }
    );
  }, [saudeData.smartwatchLogs, saudeData.relogioNome, watchDate, latestWatchLog]);

  const [watchBpm, setWatchBpm] = useState<string>(
    String(initialWatchForToday.batimentosMedio || 0)
  );
  const [watchBpmRepouso, setWatchBpmRepouso] = useState<string>(
    String(initialWatchForToday.batimentosRepouso || 60)
  );
  const [watchPassos, setWatchPassos] = useState<string>(
    String(initialWatchForToday.passos || 0)
  );
  const [watchCalorias, setWatchCalorias] = useState<string>(
    String(initialWatchForToday.caloriasPerdidas || 0)
  );
  const [watchSonoH, setWatchSonoH] = useState<string>(
    String(Math.floor((initialWatchForToday.sonoMinutos || 0) / 60))
  );
  const [watchSonoM, setWatchSonoM] = useState<string>(
    String((initialWatchForToday.sonoMinutos || 0) % 60)
  );
  const [watchObs, setWatchObs] = useState<string>(initialWatchForToday.observacoes || '');

  // Keep watch fields synced when switching logged-in user
  useEffect(() => {
    const hit =
      saudeData.smartwatchLogs.find((l) => l.data === watchDate) ||
      saudeData.smartwatchLogs[0];
    if (hit) {
      setWatchBpm(String(hit.batimentosMedio));
      setWatchBpmRepouso(String(hit.batimentosRepouso ?? 60));
      setWatchPassos(String(hit.passos));
      setWatchCalorias(String(hit.caloriasPerdidas));
      setWatchSonoH(String(Math.floor(hit.sonoMinutos / 60)));
      setWatchSonoM(String(hit.sonoMinutos % 60));
      setWatchObs(hit.observacoes || '');
    }
  }, [saudeData.smartwatchLogs, watchDate]);

  const loadWatchDateIntoForm = (dateStr: string) => {
    setWatchDate(dateStr);
    const hit = saudeData.smartwatchLogs.find((l) => l.data === dateStr);
    if (hit) {
      setWatchBpm(String(hit.batimentosMedio));
      setWatchBpmRepouso(String(hit.batimentosRepouso ?? 60));
      setWatchPassos(String(hit.passos));
      setWatchCalorias(String(hit.caloriasPerdidas));
      setWatchSonoH(String(Math.floor(hit.sonoMinutos / 60)));
      setWatchSonoM(String(hit.sonoMinutos % 60));
      setWatchObs(hit.observacoes || '');
    } else {
      setWatchBpm('72');
      setWatchBpmRepouso('60');
      setWatchPassos('0');
      setWatchCalorias('0');
      setWatchSonoH('7');
      setWatchSonoM('30');
      setWatchObs('');
    }
  };

  // Modals
  const [perfilModalOpen, setPerfilModalOpen] = useState(false);
  const [perfilForm, setPerfilForm] = useState({
    pesoAtual: String(saudeData.pesoAtual),
    pesoInicial: String(saudeData.pesoInicial),
    pesoMeta: String(saudeData.pesoMeta),
    alturaCm: String(saudeData.alturaCm),
    idade: String(saudeData.idade),
    relogioNome: saudeData.relogioNome || 'Smartwatch',
    metaPassos: String(saudeData.metaPassos),
    metaCalorias: String(saudeData.metaCalorias),
    metaSonoH: String(Math.floor(saudeData.metaSonoMinutos / 60)),
    metaSonoM: String(saudeData.metaSonoMinutos % 60),
    metaAguaMl: String(metaAguaMl),
    tamanhoCopoMl: String(tamanhoCopoMl),
    metaCaloriasIngeridas: String(metaCaloriasIngeridas),
  });

  const [pesagemModalOpen, setPesagemModalOpen] = useState(false);
  const [pesagemForm, setPesagemForm] = useState({
    data: todayIso,
    peso: String(saudeData.pesoAtual),
    nota: '',
  });

  const [exModalOpen, setExModalOpen] = useState(false);
  const [editingExId, setEditingExId] = useState<number | null>(null);
  const [exForm, setExForm] = useState<{
    nome: string;
    grupo: ExerciseGroup;
    seriesReps: string;
    carga: string;
    diasSemana: string[];
    observacoes: string;
  }>({
    nome: '',
    grupo: 'musculacao',
    seriesReps: '3x12',
    carga: '',
    diasSemana: ['Seg', 'Qua', 'Sex'],
    observacoes: '',
  });

  const [sportModalOpen, setSportModalOpen] = useState(false);
  const [editingSportId, setEditingSportId] = useState<number | null>(null);
  const [sportForm, setSportForm] = useState<{
    esporte: string;
    diasSemana: string[];
    horario: string;
    duracaoMin: string;
    local: string;
    intensidade: HealthSport['intensidade'];
    observacoes: string;
  }>({
    esporte: '',
    diasSemana: ['Ter', 'Qui'],
    horario: '19:00',
    duracaoMin: '60',
    local: '',
    intensidade: 'moderada',
    observacoes: '',
  });

  const csvImportRef = useRef<HTMLInputElement | null>(null);

  // Derived Biometrics
  const alturaM = saudeData.alturaCm > 0 ? saudeData.alturaCm / 100 : 0;
  const imc = alturaM > 0 ? saudeData.pesoAtual / (alturaM * alturaM) : 0;
  const imcInfo = classifyBmi(imc);
  const pesoSaudavelMin = alturaM > 0 ? 18.5 * alturaM * alturaM : 0;
  const pesoSaudavelMax = alturaM > 0 ? 24.9 * alturaM * alturaM : 0;

  const pesoDiffMeta = saudeData.pesoAtual - saudeData.pesoMeta;
  const isGainGoal = saudeData.pesoMeta > saudeData.pesoInicial;
  const totalDeltaToGoal = Math.abs(saudeData.pesoMeta - saudeData.pesoInicial);
  const currentDeltaFromStart = isGainGoal
    ? saudeData.pesoAtual - saudeData.pesoInicial
    : saudeData.pesoInicial - saudeData.pesoAtual;
  const weightProgressPct =
    totalDeltaToGoal > 0.05
      ? Math.max(0, Math.min(100, Math.round((currentDeltaFromStart / totalDeltaToGoal) * 100)))
      : Math.abs(pesoDiffMeta) < 0.2
        ? 100
        : 0;

  const fcMax = Math.max(120, 220 - (saudeData.idade || 30));
  const fcZonaMin = Math.round(fcMax * 0.6);
  const fcZonaMax = Math.round(fcMax * 0.8);

  const sortedWatchLogs = useMemo(
    () => [...saudeData.smartwatchLogs].sort((a, b) => b.data.localeCompare(a.data)),
    [saudeData.smartwatchLogs]
  );

  const todayOrLatestWatch =
    saudeData.smartwatchLogs.find((l) => l.data === todayIso) || sortedWatchLogs[0] || null;

  const watchAverages = useMemo(() => {
    const slice = sortedWatchLogs.slice(0, 7);
    if (slice.length === 0) {
      return { passos: 0, calorias: 0, sono: 0, bpm: 0, count: 0 };
    }
    const sum = slice.reduce(
      (acc, l) => ({
        passos: acc.passos + l.passos,
        calorias: acc.calorias + l.caloriasPerdidas,
        sono: acc.sono + l.sonoMinutos,
        bpm: acc.bpm + l.batimentosMedio,
      }),
      { passos: 0, calorias: 0, sono: 0, bpm: 0 }
    );
    return {
      passos: Math.round(sum.passos / slice.length),
      calorias: Math.round(sum.calorias / slice.length),
      sono: Math.round(sum.sono / slice.length),
      bpm: Math.round(sum.bpm / slice.length),
      count: slice.length,
    };
  }, [sortedWatchLogs]);

  const sortedPesoHistorico = useMemo(
    () => [...saudeData.pesoHistorico].sort((a, b) => b.data.localeCompare(a.data)),
    [saudeData.pesoHistorico]
  );

  const sortedMedidas = useMemo(
    () => [...medidasHistorico].sort((a, b) => b.data.localeCompare(a.data)),
    [medidasHistorico]
  );

  // Current Nutrition log for selected nutriDate
  const currentNutriLog: HealthDailyNutritionLog = useMemo(() => {
    return (
      nutricaoHistorico.find((n) => n.data === nutriDate) || {
        data: nutriDate,
        aguaMl: 0,
        refeicoes: [],
      }
    );
  }, [nutricaoHistorico, nutriDate]);

  const watchForNutriDate = useMemo(
    () => saudeData.smartwatchLogs.find((l) => l.data === nutriDate) || null,
    [saudeData.smartwatchLogs, nutriDate]
  );

  const caloriasIngeridasDia = useMemo(
    () => currentNutriLog.refeicoes.reduce((acc, r) => acc + (r.calorias || 0), 0),
    [currentNutriLog.refeicoes]
  );
  const proteinaDia = useMemo(
    () => currentNutriLog.refeicoes.reduce((acc, r) => acc + (r.proteinaG || 0), 0),
    [currentNutriLog.refeicoes]
  );
  const caloriasGastasRelogio = watchForNutriDate?.caloriasPerdidas ?? 0;
  const saldoCaloricoDia = caloriasIngeridasDia - caloriasGastasRelogio;

  const todayWeekPt = getTodayWeekDayPt();

  const filteredExercises = useMemo(() => {
    const q = exSearch.trim().toLowerCase();
    return saudeData.exercicios.filter((ex) => {
      if (exGroupFilter !== 'todos' && ex.grupo !== exGroupFilter) return false;
      if (exStatusFilter === 'pendentes' && ex.concluido) return false;
      if (exStatusFilter === 'concluidos' && !ex.concluido) return false;
      if (exDayFilter === 'hoje' && !ex.diasSemana.includes(todayWeekPt)) return false;
      if (
        exDayFilter !== 'todos' &&
        exDayFilter !== 'hoje' &&
        !ex.diasSemana.includes(exDayFilter)
      ) {
        return false;
      }
      if (
        q &&
        !ex.nome.toLowerCase().includes(q) &&
        !ex.seriesReps.toLowerCase().includes(q) &&
        !(ex.carga || '').toLowerCase().includes(q) &&
        !(ex.observacoes || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [saudeData.exercicios, exGroupFilter, exStatusFilter, exDayFilter, exSearch, todayWeekPt]);

  const completedExercisesCount = saudeData.exercicios.filter((e) => e.concluido).length;

  // Long-term series builder (Mensal 30d vs Anual 12m)
  const longTermSeries = useMemo(() => {
    const points: { label: string; rawDate: string; value: number }[] = [];

    if (longTermMetric === 'peso') {
      const mergedByDate = new Map<string, number>();
      for (const p of saudeData.pesoHistorico) mergedByDate.set(p.data, p.peso);
      for (const m of medidasHistorico) {
        if (m.pesoKg && m.pesoKg > 0) mergedByDate.set(m.data, m.pesoKg);
      }
      for (const [d, v] of mergedByDate.entries()) {
        points.push({ label: formatDatePt(d), rawDate: d, value: v });
      }
    } else if (
      longTermMetric === 'cintura' ||
      longTermMetric === 'braco' ||
      longTermMetric === 'perna' ||
      longTermMetric === 'gordura'
    ) {
      for (const m of medidasHistorico) {
        const val =
          longTermMetric === 'cintura'
            ? m.cinturaCm
            : longTermMetric === 'braco'
              ? m.bracoCm
              : longTermMetric === 'perna'
                ? m.pernaCm
                : m.gorduraPct;
        if (typeof val === 'number' && val > 0) {
          points.push({ label: formatDatePt(m.data), rawDate: m.data, value: val });
        }
      }
    } else {
      for (const l of saudeData.smartwatchLogs) {
        const val = longTermMetric === 'passos' ? l.passos : l.caloriasPerdidas;
        points.push({ label: formatDatePt(l.data), rawDate: l.data, value: val });
      }
    }

    const sortedAsc = points.sort((a, b) => a.rawDate.localeCompare(b.rawDate));

    if (longTermPeriod === 'mensal') {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 30);
      const cutoffIso = cutoff.toISOString().slice(0, 10);
      const recent = sortedAsc.filter((p) => p.rawDate >= cutoffIso);
      return recent.length > 0 ? recent : sortedAsc.slice(-15);
    }

    // Anual: aggregate monthly average over last 12 months
    const monthBuckets = new Map<string, number[]>();
    for (const p of sortedAsc) {
      const ym = p.rawDate.slice(0, 7);
      const arr = monthBuckets.get(ym) || [];
      arr.push(p.value);
      monthBuckets.set(ym, arr);
    }
    return Array.from(monthBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([ym, vals]) => {
        const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
        return {
          label: formatDatePt(ym),
          rawDate: ym,
          value: Number(avg.toFixed(1)),
        };
      });
  }, [
    longTermMetric,
    longTermPeriod,
    saudeData.pesoHistorico,
    medidasHistorico,
    saudeData.smartwatchLogs,
  ]);

  // Handlers
  const openPerfilModal = () => {
    setPerfilForm({
      pesoAtual: String(saudeData.pesoAtual),
      pesoInicial: String(saudeData.pesoInicial),
      pesoMeta: String(saudeData.pesoMeta),
      alturaCm: String(saudeData.alturaCm),
      idade: String(saudeData.idade),
      relogioNome: saudeData.relogioNome || 'Smartwatch',
      metaPassos: String(saudeData.metaPassos),
      metaCalorias: String(saudeData.metaCalorias),
      metaSonoH: String(Math.floor(saudeData.metaSonoMinutos / 60)),
      metaSonoM: String(saudeData.metaSonoMinutos % 60),
      metaAguaMl: String(metaAguaMl),
      tamanhoCopoMl: String(tamanhoCopoMl),
      metaCaloriasIngeridas: String(metaCaloriasIngeridas),
    });
    setPerfilModalOpen(true);
  };

  const handleSavePerfil = (e: React.FormEvent) => {
    e.preventDefault();
    const pesoAtual = parseFloat(perfilForm.pesoAtual.replace(',', '.'));
    const pesoInicial = parseFloat(perfilForm.pesoInicial.replace(',', '.'));
    const pesoMeta = parseFloat(perfilForm.pesoMeta.replace(',', '.'));
    const alturaCm = parseFloat(perfilForm.alturaCm.replace(',', '.'));
    const idade = parseInt(perfilForm.idade, 10);
    const metaPassos = parseInt(perfilForm.metaPassos, 10);
    const metaCalorias = parseInt(perfilForm.metaCalorias, 10);
    const metaSonoMin =
      (parseInt(perfilForm.metaSonoH, 10) || 0) * 60 +
      (parseInt(perfilForm.metaSonoM, 10) || 0);
    const nextAguaMeta = parseInt(perfilForm.metaAguaMl, 10);
    const nextCopo = parseInt(perfilForm.tamanhoCopoMl, 10);
    const nextCalIngeridas = parseInt(perfilForm.metaCaloriasIngeridas, 10);

    if (!pesoAtual || pesoAtual < 20 || pesoAtual > 350) {
      onNotify('Informe um peso atual válido (kg).', 'error');
      return;
    }
    if (!pesoMeta || pesoMeta < 20 || pesoMeta > 350) {
      onNotify('Informe um peso meta válido (kg).', 'error');
      return;
    }
    if (!alturaCm || alturaCm < 80 || alturaCm > 250) {
      onNotify('Informe uma altura válida em cm (ex: 175).', 'error');
      return;
    }
    if (!idade || idade < 5 || idade > 120) {
      onNotify('Informe uma idade válida.', 'error');
      return;
    }

    onSaveSaude({
      ...saudeData,
      pesoAtual,
      pesoInicial: !Number.isNaN(pesoInicial) && pesoInicial > 0 ? pesoInicial : pesoAtual,
      pesoMeta,
      alturaCm,
      idade,
      relogioNome: perfilForm.relogioNome.trim() || 'Smartwatch',
      metaPassos: metaPassos > 0 ? metaPassos : 8000,
      metaCalorias: metaCalorias > 0 ? metaCalorias : 500,
      metaSonoMinutos: metaSonoMin > 0 ? metaSonoMin : 450,
      metaAguaMl: nextAguaMeta > 0 ? nextAguaMeta : 2500,
      tamanhoCopoMl: nextCopo > 0 ? nextCopo : 250,
      metaCaloriasIngeridas: nextCalIngeridas > 0 ? nextCalIngeridas : 2100,
    });
    setPerfilModalOpen(false);
    onNotify('Perfil pessoal e metas atualizados!', 'success');
  };

  const handleAddPesagem = (e: React.FormEvent) => {
    e.preventDefault();
    const peso = parseFloat(pesagemForm.peso.replace(',', '.'));
    if (!peso || peso < 20 || peso > 350) {
      onNotify('Informe um peso válido.', 'error');
      return;
    }
    const existingIdx = saudeData.pesoHistorico.findIndex((p) => p.data === pesagemForm.data);
    let nextHistorico = [...saudeData.pesoHistorico];
    if (existingIdx >= 0) {
      nextHistorico[existingIdx] = {
        ...nextHistorico[existingIdx],
        peso,
        nota: pesagemForm.nota.trim() || undefined,
      };
    } else {
      nextHistorico.push({
        id: Date.now(),
        data: pesagemForm.data,
        peso,
        nota: pesagemForm.nota.trim() || undefined,
      });
    }
    nextHistorico = nextHistorico.sort((a, b) => b.data.localeCompare(a.data));
    const latestPeso = nextHistorico[0]?.peso ?? peso;

    onSaveSaude({
      ...saudeData,
      pesoAtual: latestPeso,
      pesoHistorico: nextHistorico,
    });
    setPesagemModalOpen(false);
    onNotify('Pesagem registrada com sucesso!', 'success');
  };

  const handleDeletePesagem = (id: number) => {
    onRequestConfirm('Remover este registro de peso?', () => {
      const nextHist = saudeData.pesoHistorico.filter((p) => p.id !== id);
      const sorted = [...nextHist].sort((a, b) => b.data.localeCompare(a.data));
      onSaveSaude({
        ...saudeData,
        pesoAtual: sorted[0]?.peso ?? saudeData.pesoAtual,
        pesoHistorico: nextHist,
      });
      onNotify('Registro de peso removido.', 'info');
    });
  };

  // Nutrition & Water handlers
  const upsertNutriDay = (
    dateStr: string,
    updater: (cur: HealthDailyNutritionLog) => HealthDailyNutritionLog
  ) => {
    const existing = nutricaoHistorico.find((n) => n.data === dateStr) || {
      data: dateStr,
      aguaMl: 0,
      refeicoes: [],
    };
    const updatedDay = updater(existing);
    const exists = nutricaoHistorico.some((n) => n.data === dateStr);
    const nextList = exists
      ? nutricaoHistorico.map((n) => (n.data === dateStr ? updatedDay : n))
      : [updatedDay, ...nutricaoHistorico];
    onSaveSaude({
      ...saudeData,
      nutricaoHistorico: nextList.sort((a, b) => b.data.localeCompare(a.data)),
    });
  };

  const handleAdjustWater = (deltaMl: number) => {
    upsertNutriDay(nutriDate, (cur) => ({
      ...cur,
      aguaMl: Math.max(0, cur.aguaMl + deltaMl),
    }));
  };

  const handleAddCustomWater = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseInt(customWaterInput, 10);
    if (!val || val <= 0) return;
    handleAdjustWater(val);
    setCustomWaterInput('');
    onNotify(`+${val} ml de água registrados!`, 'success');
  };

  const handleAddMeal = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = mealNome.trim();
    const cal = parseInt(mealCalorias, 10);
    if (!clean) {
      onNotify('Informe o nome da refeição ou alimento.', 'error');
      return;
    }
    if (Number.isNaN(cal) || cal <= 0) {
      onNotify('Informe as calorias da refeição.', 'error');
      return;
    }
    const prot = parseInt(mealProteina, 10);
    const entry: HealthMealEntry = {
      id: Date.now(),
      horario: mealHorario || getNowTimeHm(),
      tipo: mealTipo,
      nome: clean,
      calorias: cal,
      proteinaG: !Number.isNaN(prot) && prot > 0 ? prot : undefined,
    };
    upsertNutriDay(nutriDate, (cur) => ({
      ...cur,
      refeicoes: [...cur.refeicoes, entry],
    }));
    setMealNome('');
    setMealCalorias('');
    setMealProteina('');
    onNotify('Refeição adicionada!', 'success');
  };

  const handleDeleteMeal = (mealId: number) => {
    upsertNutriDay(nutriDate, (cur) => ({
      ...cur,
      refeicoes: cur.refeicoes.filter((m) => m.id !== mealId),
    }));
  };

  // Body Measurements handlers
  const openNewMedidaModal = () => {
    const latest = sortedMedidas[0];
    setMedidaForm({
      data: todayIso,
      pesoKg: String(saudeData.pesoAtual),
      cinturaCm: latest?.cinturaCm ? String(latest.cinturaCm) : '',
      bracoCm: latest?.bracoCm ? String(latest.bracoCm) : '',
      pernaCm: latest?.pernaCm ? String(latest.pernaCm) : '',
      gorduraPct: latest?.gorduraPct ? String(latest.gorduraPct) : '',
      nota: '',
    });
    setMedidaModalOpen(true);
  };

  const handleSaveMedida = (e: React.FormEvent) => {
    e.preventDefault();
    const parseOpt = (v: string) => {
      const n = parseFloat(v.replace(',', '.'));
      return !Number.isNaN(n) && n > 0 ? n : undefined;
    };
    const pesoKg = parseOpt(medidaForm.pesoKg);
    const cinturaCm = parseOpt(medidaForm.cinturaCm);
    const bracoCm = parseOpt(medidaForm.bracoCm);
    const pernaCm = parseOpt(medidaForm.pernaCm);
    const gorduraPct = parseOpt(medidaForm.gorduraPct);

    if (!pesoKg && !cinturaCm && !bracoCm && !pernaCm && !gorduraPct) {
      onNotify('Preencha ao menos uma medida para salvar.', 'error');
      return;
    }

    const existingIdx = medidasHistorico.findIndex((m) => m.data === medidaForm.data);
    const entry: HealthBodyMeasurement = {
      id: existingIdx >= 0 ? medidasHistorico[existingIdx].id : Date.now(),
      data: medidaForm.data,
      pesoKg,
      cinturaCm,
      bracoCm,
      pernaCm,
      gorduraPct,
      nota: medidaForm.nota.trim() || undefined,
    };

    const nextMedidas =
      existingIdx >= 0
        ? medidasHistorico.map((m, i) => (i === existingIdx ? entry : m))
        : [entry, ...medidasHistorico];
    nextMedidas.sort((a, b) => b.data.localeCompare(a.data));

    // Also keep pesoHistorico & pesoAtual synced if pesoKg entered
    let nextPesoHist = [...saudeData.pesoHistorico];
    let nextPesoAtual = saudeData.pesoAtual;
    if (pesoKg) {
      const pIdx = nextPesoHist.findIndex((p) => p.data === medidaForm.data);
      if (pIdx >= 0) {
        nextPesoHist[pIdx] = { ...nextPesoHist[pIdx], peso: pesoKg };
      } else {
        nextPesoHist.push({
          id: Date.now() + 1,
          data: medidaForm.data,
          peso: pesoKg,
          nota: medidaForm.nota.trim() || 'Via medidas corporais',
        });
      }
      nextPesoHist = nextPesoHist.sort((a, b) => b.data.localeCompare(a.data));
      nextPesoAtual = nextPesoHist[0]?.peso ?? pesoKg;
    }

    onSaveSaude({
      ...saudeData,
      pesoAtual: nextPesoAtual,
      pesoHistorico: nextPesoHist,
      medidasHistorico: nextMedidas,
    });
    setMedidaModalOpen(false);
    onNotify('Medidas corporais salvas!', 'success');
  };

  const handleDeleteMedida = (id: number) => {
    onRequestConfirm('Excluir este registro de medidas corporais?', () => {
      onSaveSaude({
        ...saudeData,
        medidasHistorico: medidasHistorico.filter((m) => m.id !== id),
      });
      onNotify('Medida removida.', 'info');
    });
  };

  // Exercise handlers
  const handleQuickAddExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickExNome.trim();
    if (!clean) return;
    const nextEx: HealthExercise = {
      id: Date.now(),
      nome: clean,
      grupo: quickExGrupo,
      seriesReps: quickExSeries.trim() || '3x12',
      carga: quickExCarga.trim() || undefined,
      diasSemana: [todayWeekPt],
      concluido: false,
    };
    onSaveSaude({
      ...saudeData,
      exercicios: [nextEx, ...saudeData.exercicios],
    });
    setQuickExNome('');
    setQuickExCarga('');
    onNotify('Exercício adicionado à lista!', 'success');
  };

  const handleToggleExercise = (id: number) => {
    const now = new Date();
    const stamp = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    const nextEx = saudeData.exercicios.map((ex) =>
      ex.id === id
        ? {
            ...ex,
            concluido: !ex.concluido,
            concluidoEm: !ex.concluido ? stamp : undefined,
          }
        : ex
    );
    onSaveSaude({ ...saudeData, exercicios: nextEx });
  };

  const handleResetExercises = () => {
    if (completedExercisesCount === 0) return;
    onRequestConfirm('Desmarcar todos os exercícios concluídos para iniciar novo treino?', () => {
      onSaveSaude({
        ...saudeData,
        exercicios: saudeData.exercicios.map((ex) => ({
          ...ex,
          concluido: false,
          concluidoEm: undefined,
        })),
      });
      onNotify('Lista de exercícios reiniciada.', 'success');
    });
  };

  const openNewExModal = () => {
    setEditingExId(null);
    setExForm({
      nome: '',
      grupo: 'musculacao',
      seriesReps: '3x12',
      carga: '',
      diasSemana: ['Seg', 'Qua', 'Sex'],
      observacoes: '',
    });
    setExModalOpen(true);
  };

  const openEditExModal = (ex: HealthExercise) => {
    setEditingExId(ex.id);
    setExForm({
      nome: ex.nome,
      grupo: ex.grupo,
      seriesReps: ex.seriesReps,
      carga: ex.carga || '',
      diasSemana: ex.diasSemana.length > 0 ? ex.diasSemana : ['Seg'],
      observacoes: ex.observacoes || '',
    });
    setExModalOpen(true);
  };

  const handleSaveExModal = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = exForm.nome.trim();
    if (!clean) {
      onNotify('Informe o nome do exercício.', 'error');
      return;
    }
    const dias = exForm.diasSemana.length > 0 ? exForm.diasSemana : [todayWeekPt];
    if (editingExId !== null) {
      onSaveSaude({
        ...saudeData,
        exercicios: saudeData.exercicios.map((ex) =>
          ex.id === editingExId
            ? {
                ...ex,
                nome: clean,
                grupo: exForm.grupo,
                seriesReps: exForm.seriesReps.trim() || '3x12',
                carga: exForm.carga.trim() || undefined,
                diasSemana: dias,
                observacoes: exForm.observacoes.trim() || undefined,
              }
            : ex
        ),
      });
      onNotify('Exercício atualizado!', 'success');
    } else {
      const novo: HealthExercise = {
        id: Date.now(),
        nome: clean,
        grupo: exForm.grupo,
        seriesReps: exForm.seriesReps.trim() || '3x12',
        carga: exForm.carga.trim() || undefined,
        diasSemana: dias,
        observacoes: exForm.observacoes.trim() || undefined,
        concluido: false,
      };
      onSaveSaude({
        ...saudeData,
        exercicios: [novo, ...saudeData.exercicios],
      });
      onNotify('Exercício cadastrado!', 'success');
    }
    setExModalOpen(false);
  };

  const handleDeleteExercise = (ex: HealthExercise) => {
    onRequestConfirm(`Remover "${ex.nome}" da sua lista de exercícios?`, () => {
      onSaveSaude({
        ...saudeData,
        exercicios: saudeData.exercicios.filter((item) => item.id !== ex.id),
      });
      onNotify('Exercício removido.', 'info');
    });
  };

  // Load Progression handlers
  const activeLoadExercise = useMemo(
    () => saudeData.exercicios.find((e) => e.id === loadModalExId) || null,
    [saudeData.exercicios, loadModalExId]
  );

  const openLoadModal = (ex: HealthExercise) => {
    const parsedNum = parseFloat((ex.carga || '').replace(',', '.').replace(/[^0-9.]/g, ''));
    setLoadModalExId(ex.id);
    setLoadForm({
      data: todayIso,
      cargaKg: !Number.isNaN(parsedNum) && parsedNum > 0 ? String(parsedNum) : '',
      reps: ex.seriesReps || '3x12',
      nota: '',
    });
  };

  const handleAddLoadEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLoadExercise) return;
    const kg = parseFloat(loadForm.cargaKg.replace(',', '.'));
    if (Number.isNaN(kg) || kg <= 0) {
      onNotify('Informe uma carga válida em kg.', 'error');
      return;
    }
    const entry: HealthLoadEntry = {
      id: Date.now(),
      data: loadForm.data,
      cargaKg: kg,
      cargaTexto: `${kg} kg`,
      reps: loadForm.reps.trim() || undefined,
      nota: loadForm.nota.trim() || undefined,
    };
    const nextHist = [...(activeLoadExercise.historicoCargas || []), entry].sort((a, b) =>
      b.data.localeCompare(a.data)
    );
    const latest = nextHist[0];
    onSaveSaude({
      ...saudeData,
      exercicios: saudeData.exercicios.map((ex) =>
        ex.id === activeLoadExercise.id
          ? {
              ...ex,
              carga: latest?.cargaTexto || ex.carga,
              seriesReps: latest?.reps || ex.seriesReps,
              historicoCargas: nextHist,
            }
          : ex
      ),
    });
    setLoadForm((prev) => ({ ...prev, nota: '' }));
    onNotify(`Carga de ${kg} kg registrada em ${activeLoadExercise.nome}!`, 'success');
  };

  const handleDeleteLoadEntry = (entryId: number) => {
    if (!activeLoadExercise) return;
    const nextHist = (activeLoadExercise.historicoCargas || []).filter((l) => l.id !== entryId);
    onSaveSaude({
      ...saudeData,
      exercicios: saudeData.exercicios.map((ex) =>
        ex.id === activeLoadExercise.id ? { ...ex, historicoCargas: nextHist } : ex
      ),
    });
  };

  // Sport handlers
  const openNewSportModal = () => {
    setEditingSportId(null);
    setSportForm({
      esporte: '',
      diasSemana: ['Ter', 'Qui'],
      horario: '19:00',
      duracaoMin: '60',
      local: '',
      intensidade: 'moderada',
      observacoes: '',
    });
    setSportModalOpen(true);
  };

  const openEditSportModal = (sp: HealthSport) => {
    setEditingSportId(sp.id);
    setSportForm({
      esporte: sp.esporte,
      diasSemana: sp.diasSemana,
      horario: sp.horario,
      duracaoMin: String(sp.duracaoMin),
      local: sp.local || '',
      intensidade: sp.intensidade,
      observacoes: sp.observacoes || '',
    });
    setSportModalOpen(true);
  };

  const handleSaveSportModal = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sportForm.esporte.trim();
    if (!clean) {
      onNotify('Informe o nome do esporte ou atividade.', 'error');
      return;
    }
    const dias = sportForm.diasSemana.length > 0 ? sportForm.diasSemana : [todayWeekPt];
    const duracao = Math.max(5, parseInt(sportForm.duracaoMin, 10) || 45);
    if (editingSportId !== null) {
      onSaveSaude({
        ...saudeData,
        esportes: saudeData.esportes.map((sp) =>
          sp.id === editingSportId
            ? {
                ...sp,
                esporte: clean,
                diasSemana: dias,
                horario: sportForm.horario || '19:00',
                duracaoMin: duracao,
                local: sportForm.local.trim() || undefined,
                intensidade: sportForm.intensidade,
                observacoes: sportForm.observacoes.trim() || undefined,
              }
            : sp
        ),
      });
      onNotify('Esporte atualizado!', 'success');
    } else {
      const novo: HealthSport = {
        id: Date.now(),
        esporte: clean,
        diasSemana: dias,
        horario: sportForm.horario || '19:00',
        duracaoMin: duracao,
        local: sportForm.local.trim() || undefined,
        intensidade: sportForm.intensidade,
        observacoes: sportForm.observacoes.trim() || undefined,
      };
      onSaveSaude({
        ...saudeData,
        esportes: [...saudeData.esportes, novo],
      });
      onNotify('Esporte adicionado à agenda!', 'success');
    }
    setSportModalOpen(false);
  };

  const handleMarkSportPracticed = (sp: HealthSport) => {
    const now = new Date();
    const stamp = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    onSaveSaude({
      ...saudeData,
      esportes: saudeData.esportes.map((item) =>
        item.id === sp.id ? { ...item, ultimaPratica: stamp } : item
      ),
    });
    onNotify(`Treino de "${sp.esporte}" registrado!`, 'success');
  };

  const handleDeleteSport = (sp: HealthSport) => {
    onRequestConfirm(`Remover "${sp.esporte}" dos esportes praticados?`, () => {
      onSaveSaude({
        ...saudeData,
        esportes: saudeData.esportes.filter((item) => item.id !== sp.id),
      });
      onNotify('Esporte removido.', 'info');
    });
  };

  // Smartwatch handlers
  const handleSaveWatchLog = (e: React.FormEvent) => {
    e.preventDefault();
    const bpm = Math.max(0, parseInt(watchBpm, 10) || 0);
    const bpmRepouso = Math.max(0, parseInt(watchBpmRepouso, 10) || 0);
    const passos = Math.max(0, parseInt(watchPassos, 10) || 0);
    const calorias = Math.max(0, parseInt(watchCalorias, 10) || 0);
    const sonoH = Math.max(0, parseInt(watchSonoH, 10) || 0);
    const sonoM = Math.max(0, Math.min(59, parseInt(watchSonoM, 10) || 0));
    const sonoMinutos = sonoH * 60 + sonoM;

    const existingIdx = saudeData.smartwatchLogs.findIndex((l) => l.data === watchDate);
    const entry: HealthSmartwatchLog = {
      id: existingIdx >= 0 ? saudeData.smartwatchLogs[existingIdx].id : Date.now(),
      data: watchDate,
      relogioModelo: saudeData.relogioNome || 'Smartwatch',
      batimentosMedio: bpm,
      batimentosRepouso: bpmRepouso > 0 ? bpmRepouso : undefined,
      passos,
      caloriasPerdidas: calorias,
      sonoMinutos,
      observacoes: watchObs.trim() || undefined,
    };

    const nextLogs =
      existingIdx >= 0
        ? saudeData.smartwatchLogs.map((l, idx) => (idx === existingIdx ? entry : l))
        : [entry, ...saudeData.smartwatchLogs];

    onSaveSaude({
      ...saudeData,
      smartwatchLogs: nextLogs.sort((a, b) => b.data.localeCompare(a.data)),
    });
    onNotify(`Dados do smartwatch salvos para ${formatDatePt(watchDate)}!`, 'success');
  };

  const handleDeleteWatchLog = (log: HealthSmartwatchLog) => {
    onRequestConfirm(`Excluir registro do smartwatch de ${formatDatePt(log.data)}?`, () => {
      onSaveSaude({
        ...saudeData,
        smartwatchLogs: saudeData.smartwatchLogs.filter((l) => l.id !== log.id),
      });
      onNotify('Leitura do smartwatch removida.', 'info');
    });
  };

  const handleExportWatchCsv = () => {
    if (sortedWatchLogs.length === 0) {
      onNotify('Sem registros de smartwatch para exportar.', 'info');
      return;
    }
    const header =
      'data,batimentos_medio,batimentos_repouso,passos,calorias_kcal,sono_min,observacoes';
    const rows = sortedWatchLogs.map((l) =>
      [
        l.data,
        l.batimentosMedio,
        l.batimentosRepouso ?? '',
        l.passos,
        l.caloriasPerdidas,
        l.sonoMinutos,
        `"${(l.observacoes || '').replace(/"/g, '""')}"`,
      ].join(',')
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smartwatch-saude-${todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Histórico do smartwatch exportado em CSV.', 'success');
  };

  const handleImportWatchCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        const lines = text.split(/\r?\n/).filter((line) => line.trim());
        if (lines.length < 2) {
          onNotify('Arquivo CSV vazio ou sem dados.', 'error');
          return;
        }
        const imported: HealthSmartwatchLog[] = [];
        for (let i = 1; i < lines.length; i++) {
          const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
          const dateVal = cols[0];
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) continue;
          imported.push({
            id: Date.now() + i,
            data: dateVal,
            relogioModelo: saudeData.relogioNome || 'Smartwatch',
            batimentosMedio: parseInt(cols[1], 10) || 0,
            batimentosRepouso: parseInt(cols[2], 10) || undefined,
            passos: parseInt(cols[3], 10) || 0,
            caloriasPerdidas: parseInt(cols[4], 10) || 0,
            sonoMinutos: parseInt(cols[5], 10) || 0,
            observacoes: cols[6] || undefined,
          });
        }
        if (imported.length === 0) {
          onNotify('Nenhuma linha válida encontrada (use formato YYYY-MM-DD).', 'error');
          return;
        }
        const mergedMap = new Map<string, HealthSmartwatchLog>();
        for (const oldLog of saudeData.smartwatchLogs) {
          mergedMap.set(oldLog.data, oldLog);
        }
        for (const imp of imported) {
          mergedMap.set(imp.data, imp);
        }
        const merged = Array.from(mergedMap.values()).sort((a, b) =>
          b.data.localeCompare(a.data)
        );
        onSaveSaude({ ...saudeData, smartwatchLogs: merged });
        onNotify(`${imported.length} registro(s) importado(s) do CSV!`, 'success');
      } catch {
        onNotify('Erro ao ler o arquivo CSV.', 'error');
      } finally {
        if (csvImportRef.current) csvImportRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  // Chart data (oldest -> newest, up to 7 entries)
  const chartLogs = useMemo(() => {
    return [...sortedWatchLogs].slice(0, 7).reverse();
  }, [sortedWatchLogs]);

  const getChartValue = (log: HealthSmartwatchLog) => {
    if (chartMetric === 'passos') return log.passos;
    if (chartMetric === 'calorias') return log.caloriasPerdidas;
    if (chartMetric === 'sono') return Number((log.sonoMinutos / 60).toFixed(1));
    return log.batimentosMedio;
  };

  const chartGoalValue =
    chartMetric === 'passos'
      ? saudeData.metaPassos
      : chartMetric === 'calorias'
        ? saudeData.metaCalorias
        : chartMetric === 'sono'
          ? Number((saudeData.metaSonoMinutos / 60).toFixed(1))
          : fcZonaMax;

  const chartMaxValue = Math.max(
    chartGoalValue || 1,
    ...chartLogs.map((l) => getChartValue(l)),
    1
  );

  // SECTION: Hidratação & Alimentação
  const renderNutritionSection = () => {
    const waterPct = Math.min(100, Math.round((currentNutriLog.aguaMl / metaAguaMl) * 100));
    const cupsCount = (currentNutriLog.aguaMl / tamanhoCopoMl).toFixed(1).replace('.0', '');
    const targetCups = Math.ceil(metaAguaMl / tamanhoCopoMl);
    const calIngeridaPct = Math.min(
      100,
      Math.round((caloriasIngeridasDia / metaCaloriasIngeridas) * 100)
    );
    const netMeta = metaCaloriasIngeridas - saudeData.metaCalorias;

    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Hidratação */}
        <div className="xl:col-span-5 bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
                <Droplets className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Hidratação Diária</h3>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  Meta: {(metaAguaMl / 1000).toFixed(2)} L ({targetCups} copos de {tamanhoCopoMl}ml)
                </p>
              </div>
            </div>
            <input
              type="date"
              value={nutriDate}
              onChange={(e) => setNutriDate(e.target.value)}
              aria-label="Data da hidratação e alimentação"
              className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span className="text-2xl sm:text-3xl font-extrabold text-sky-400 font-mono tabular-nums">
                  {(currentNutriLog.aguaMl / 1000).toFixed(2)} L
                </span>
                <span className="text-xs text-slate-400 font-mono tabular-nums ml-2">
                  ({currentNutriLog.aguaMl} ml · {cupsCount} copos)
                </span>
              </div>
              <span className="text-sm font-bold font-mono tabular-nums text-white">
                {waterPct}%
              </span>
            </div>

            <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-500 transition-all"
                style={{ width: `${waterPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleAdjustWater(tamanhoCopoMl)}
                className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
              >
                +1 Copo ({tamanhoCopoMl}ml)
              </button>
              <button
                type="button"
                onClick={() => handleAdjustWater(500)}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
              >
                +500 ml
              </button>
              <button
                type="button"
                onClick={() => handleAdjustWater(-tamanhoCopoMl)}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
              >
                -1 Copo
              </button>
            </div>
          </div>

          <form onSubmit={handleAddCustomWater} className="flex items-center gap-2">
            <input
              type="number"
              min={10}
              max={5000}
              value={customWaterInput}
              onChange={(e) => setCustomWaterInput(e.target.value)}
              placeholder="Outro volume (ml) ex: 350"
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              Somar ml
            </button>
          </form>
        </div>

        {/* Alimentação & Balanço Calórico vs Smartwatch */}
        <div className="xl:col-span-7 bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <Utensils className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Alimentação vs Calorias do Smartwatch
                </h3>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  {formatDatePt(nutriDate)} · Meta ingestão: {metaCaloriasIngeridas} kcal · Proteína:{' '}
                  {proteinaDia}g
                </p>
              </div>
            </div>
          </div>

          {/* Comparativo 3 colunas */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-1">
              <span className="text-[11px] text-slate-400">Calorias Ingeridas</span>
              <p className="text-lg font-extrabold text-emerald-400 font-mono tabular-nums">
                {caloriasIngeridasDia} kcal
              </p>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    caloriasIngeridasDia > metaCaloriasIngeridas ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${calIngeridaPct}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                {calIngeridaPct}% de {metaCaloriasIngeridas} kcal
              </p>
            </div>

            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-1">
              <span className="text-[11px] text-slate-400">Gastas no Smartwatch</span>
              <p className="text-lg font-extrabold text-orange-400 font-mono tabular-nums">
                -{caloriasGastasRelogio} kcal
              </p>
              <p className="text-[11px] text-slate-500">
                {watchForNutriDate
                  ? `Lido do relógio (${formatDatePt(nutriDate)})`
                  : 'Sem leitura do relógio nesta data'}
              </p>
            </div>

            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-1">
              <span className="text-[11px] text-slate-400">Saldo Calórico Líquido</span>
              <p
                className={`text-lg font-extrabold font-mono tabular-nums ${
                  saldoCaloricoDia <= netMeta ? 'text-cyan-400' : 'text-amber-400'
                }`}
              >
                {saldoCaloricoDia} kcal
              </p>
              <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                {saldoCaloricoDia <= netMeta
                  ? `Dentro da meta líquida (${netMeta} kcal)`
                  : `Acima da meta líquida (+${saldoCaloricoDia - netMeta} kcal)`}
              </p>
            </div>
          </div>

          {/* Adicionar Refeição */}
          <form
            onSubmit={handleAddMeal}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-slate-950/70 border border-slate-800 rounded-xl p-2.5"
          >
            <select
              value={mealTipo}
              onChange={(e) => setMealTipo(e.target.value as MealType)}
              className="sm:col-span-3 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              {(Object.keys(MEAL_TYPE_LABELS) as MealType[]).map((t) => (
                <option key={t} value={t}>
                  {MEAL_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={mealNome}
              onChange={(e) => setMealNome(e.target.value)}
              placeholder="O que comeu (ex: Arroz, frango e salada)..."
              className="sm:col-span-4 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <input
              type="number"
              min={1}
              max={5000}
              value={mealCalorias}
              onChange={(e) => setMealCalorias(e.target.value)}
              placeholder="kcal"
              className="sm:col-span-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <input
              type="number"
              min={0}
              max={400}
              value={mealProteina}
              onChange={(e) => setMealProteina(e.target.value)}
              placeholder="Prot(g)"
              className="sm:col-span-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="sm:col-span-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-2.5 py-2 rounded-lg transition cursor-pointer whitespace-nowrap"
            >
              + Add
            </button>
          </form>

          {/* Lista de refeições do dia */}
          {currentNutriLog.refeicoes.length === 0 ? (
            <p className="text-xs text-slate-500 py-2 text-center">
              Nenhuma refeição registrada para {formatDatePt(nutriDate)}.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/70 border border-slate-800 rounded-xl overflow-hidden bg-slate-950/60">
              {currentNutriLog.refeicoes.map((meal) => (
                <div
                  key={meal.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">{meal.nome}</p>
                    <p className="text-slate-400 font-mono tabular-nums">
                      {MEAL_TYPE_LABELS[meal.tipo]} · {meal.horario}
                      {meal.proteinaG ? ` · ${meal.proteinaG}g proteína` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono tabular-nums font-bold text-emerald-400">
                      {meal.calorias} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteMeal(meal.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-900 cursor-pointer"
                      title="Remover refeição"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // SECTION: Medidas Corporais & Gráficos de Longo Prazo (Mensal / Anual)
  const renderMeasurementsSection = () => {
    const values = longTermSeries.map((p) => p.value);
    const minVal = values.length > 0 ? Math.min(...values) : 0;
    const maxVal = values.length > 0 ? Math.max(...values) : 100;
    const span = maxVal - minVal || 1;
    const firstVal = values[0];
    const lastVal = values[values.length - 1];
    const deltaVal = values.length >= 2 ? lastVal - firstVal : 0;

    const unitLabel =
      longTermMetric === 'peso'
        ? 'kg'
        : longTermMetric === 'gordura'
          ? '%'
          : longTermMetric === 'passos'
            ? 'passos'
            : longTermMetric === 'calorias'
              ? 'kcal'
              : 'cm';

    const svgW = 640;
    const svgH = 200;
    const padX = 36;
    const padY = 22;
    const innerW = svgW - padX * 2;
    const innerH = svgH - padY * 2;

    const coords = longTermSeries.map((p, idx) => {
      const x =
        longTermSeries.length === 1
          ? svgW / 2
          : padX + (idx / (longTermSeries.length - 1)) * innerW;
      const y = padY + innerH - ((p.value - minVal) / span) * innerH;
      return { ...p, x, y };
    });

    const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
    const areaPath =
      coords.length >= 2
        ? `${linePath} L ${coords[coords.length - 1].x} ${padY + innerH} L ${coords[0].x} ${padY + innerH} Z`
        : '';

    return (
      <div className="space-y-5">
        {/* Gráfico de Evolução Mensal / Anual */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white">
                  Evolução de Longo Prazo ({longTermPeriod === 'mensal' ? 'Mensal' : 'Anual'})
                </h3>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  {longTermSeries.length > 0
                    ? `Início: ${firstVal} ${unitLabel} · Atual: ${lastVal} ${unitLabel} · Variação: ${
                        deltaVal > 0 ? '+' : ''
                      }${deltaVal.toFixed(1)} ${unitLabel}`
                    : 'Adicione registros para visualizar a curva de evolução'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setLongTermPeriod('mensal')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    longTermPeriod === 'mensal'
                      ? 'bg-purple-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Mensal (30d)
                </button>
                <button
                  type="button"
                  onClick={() => setLongTermPeriod('anual')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    longTermPeriod === 'anual'
                      ? 'bg-purple-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Anual (12m)
                </button>
              </div>

              <select
                value={longTermMetric}
                onChange={(e) => setLongTermMetric(e.target.value as LongTermMetric)}
                aria-label="Métrica do gráfico de evolução"
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
              >
                <option value="peso">Peso (kg)</option>
                <option value="cintura">Cintura (cm)</option>
                <option value="braco">Braço (cm)</option>
                <option value="perna">Perna (cm)</option>
                <option value="gordura">% Gordura</option>
                <option value="passos">Passos (Smartwatch)</option>
                <option value="calorias">Calorias Gastas (Smartwatch)</option>
              </select>
            </div>
          </div>

          {coords.length === 0 ? (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-400">
              Sem dados suficientes para esta métrica ainda.
            </div>
          ) : (
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 sm:p-4">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-44 sm:h-52 overflow-visible"
                role="img"
                aria-label="Gráfico de evolução de medidas e saúde"
              >
                <defs>
                  <linearGradient id="saudeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a855f7" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#a855f7" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {[0, 0.5, 1].map((t) => {
                  const y = padY + t * innerH;
                  const val = maxVal - t * span;
                  return (
                    <g key={t}>
                      <line
                        x1={padX}
                        y1={y}
                        x2={svgW - padX}
                        y2={y}
                        stroke="rgba(148,163,184,0.12)"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={padX - 6}
                        y={y + 4}
                        textAnchor="end"
                        fill="#94a3b8"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {val.toFixed(longTermMetric === 'passos' || longTermMetric === 'calorias' ? 0 : 1)}
                      </text>
                    </g>
                  );
                })}
                {areaPath && <path d={areaPath} fill="url(#saudeGrad)" />}
                {coords.length >= 2 && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#c084fc"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {coords.map((c, idx) => {
                  const showLabel =
                    coords.length <= 7 ||
                    idx === 0 ||
                    idx === coords.length - 1 ||
                    idx % Math.ceil(coords.length / 6) === 0;
                  return (
                    <g key={`${c.rawDate}-${idx}`}>
                      <circle cx={c.x} cy={c.y} r="4.5" fill="#0f172a" stroke="#e879f9" strokeWidth="2.5" />
                      {showLabel && (
                        <>
                          <text
                            x={c.x}
                            y={c.y - 10}
                            textAnchor="middle"
                            fill="#f8fafc"
                            fontSize="10"
                            fontFamily="monospace"
                          >
                            {c.value}
                          </text>
                          <text
                            x={c.x}
                            y={svgH - 4}
                            textAnchor="middle"
                            fill="#64748b"
                            fontSize="9.5"
                            fontFamily="monospace"
                          >
                            {c.label}
                          </text>
                        </>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        {/* Tabela de Medidas Corporais */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                <Ruler className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Medidas Corporais</h3>
                <p className="text-xs text-slate-400">
                  Cintura, braço, perna, % de gordura e peso por data
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openNewMedidaModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Medidas</span>
            </button>
          </div>

          {sortedMedidas.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              Nenhuma medida corporal registrada ainda.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[580px]">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="py-2 pr-3">Data</th>
                    <th className="py-2 px-2 text-right">Peso</th>
                    <th className="py-2 px-2 text-right">Cintura</th>
                    <th className="py-2 px-2 text-right">Braço</th>
                    <th className="py-2 px-2 text-right">Perna</th>
                    <th className="py-2 px-2 text-right">% Gordura</th>
                    <th className="py-2 px-2">Obs</th>
                    <th className="py-2 pl-2 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-xs font-mono tabular-nums">
                  {sortedMedidas.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3 text-white">{formatDatePt(m.data)}</td>
                      <td className="py-2.5 px-2 text-right text-slate-200">
                        {m.pesoKg ? `${m.pesoKg.toFixed(1)} kg` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right text-purple-300">
                        {m.cinturaCm ? `${m.cinturaCm.toFixed(1)} cm` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right text-cyan-300">
                        {m.bracoCm ? `${m.bracoCm.toFixed(1)} cm` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right text-emerald-300">
                        {m.pernaCm ? `${m.pernaCm.toFixed(1)} cm` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right text-amber-300">
                        {m.gorduraPct ? `${m.gorduraPct.toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-2.5 px-2 font-sans text-slate-400">{m.nota || '—'}</td>
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteMedida(m.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                          title="Excluir medida"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  // SECTION: Smartwatch
  const renderSmartwatchSection = () => {
    const curPassos = parseInt(watchPassos, 10) || 0;
    const curCalorias = parseInt(watchCalorias, 10) || 0;
    const curBpm = parseInt(watchBpm, 10) || 0;
    const curSonoMin = (parseInt(watchSonoH, 10) || 0) * 60 + (parseInt(watchSonoM, 10) || 0);
    const hrZone = classifyHeartRateZone(curBpm, fcMax);
    const stepsPct = Math.min(100, Math.round((curPassos / (saudeData.metaPassos || 8000)) * 100));
    const calPct = Math.min(100, Math.round((curCalorias / (saudeData.metaCalorias || 500)) * 100));
    const sleepPct = Math.min(
      100,
      Math.round((curSonoMin / (saudeData.metaSonoMinutos || 450)) * 100)
    );
    const approxKm = (curPassos * 0.00075).toFixed(2);

    return (
      <div className="space-y-5">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
                <Watch className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white">
                  Leitura do Smartwatch · {saudeData.relogioNome || 'Relógio Inteligente'}
                </h3>
                <p className="text-xs text-slate-400">
                  Registre batimentos, passos, calorias perdidas e tempo de sono por dia
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={watchDate}
                onChange={(e) => loadWatchDateIntoForm(e.target.value)}
                aria-label="Data da leitura do smartwatch"
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
              />
              <button
                type="button"
                onClick={handleExportWatchCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar CSV</span>
              </button>
              <button
                type="button"
                onClick={() => csvImportRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Importar CSV</span>
              </button>
              <input
                ref={csvImportRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleImportWatchCsv}
                className="hidden"
              />
            </div>
          </div>

          <form onSubmit={handleSaveWatchLog} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {/* Batimentos Cardíacos */}
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <HeartPulse className="w-4 h-4 text-rose-400" />
                    Batimentos Cardíacos
                  </span>
                  <span className={`text-[11px] font-medium ${hrZone.colorClass}`}>
                    {hrZone.label}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Médio (bpm)</label>
                    <input
                      type="number"
                      min={30}
                      max={230}
                      value={watchBpm}
                      onChange={(e) => setWatchBpm(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-rose-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Repouso (bpm)</label>
                    <input
                      type="number"
                      min={30}
                      max={160}
                      value={watchBpmRepouso}
                      onChange={(e) => setWatchBpmRepouso(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                  FC Máx estimada: {fcMax} bpm · Aeróbica {fcZonaMin}–{fcZonaMax}
                </p>
              </div>

              {/* Passos do Dia */}
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Footprints className="w-4 h-4 text-emerald-400" />
                    Passos do Dia
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-emerald-400">
                    {stepsPct}%
                  </span>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Total de passos (Meta: {saudeData.metaPassos.toLocaleString('pt-BR')})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={150000}
                    value={watchPassos}
                    onChange={(e) => setWatchPassos(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${stepsPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                  Distância est.: ~{approxKm} km
                </p>
              </div>

              {/* Calorias Perdidas */}
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-orange-400" />
                    Calorias Perdidas
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-orange-400">
                    {calPct}%
                  </span>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Gasto ativo (kcal · Meta: {saudeData.metaCalorias})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={15000}
                    value={watchCalorias}
                    onChange={(e) => setWatchCalorias(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-orange-500 transition-all"
                    style={{ width: `${calPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                  Média 7d: {watchAverages.calorias} kcal/dia
                </p>
              </div>

              {/* Tempo de Sono */}
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Moon className="w-4 h-4 text-indigo-400" />
                    Tempo de Sono
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-indigo-400">
                    {sleepPct}%
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Horas</label>
                    <input
                      type="number"
                      min={0}
                      max={24}
                      value={watchSonoH}
                      onChange={(e) => setWatchSonoH(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Minutos</label>
                    <input
                      type="number"
                      min={0}
                      max={59}
                      value={watchSonoM}
                      onChange={(e) => setWatchSonoM(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-500 transition-all"
                    style={{ width: `${sleepPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                  Meta: {formatMinutesToHhMm(saudeData.metaSonoMinutos)}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <input
                type="text"
                value={watchObs}
                onChange={(e) => setWatchObs(e.target.value)}
                placeholder="Observação do dia (ex: dormi bem, treino puxado, recuperação...)"
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
              />
              <button
                type="submit"
                className="bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
              >
                Salvar Leitura ({formatDatePt(watchDate)})
              </button>
            </div>
          </form>
        </div>

        {/* Gráfico e Histórico Smartwatch */}
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
          <div className="xl:col-span-2 bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-white">Últimos 7 Registros</h4>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  Média: {watchAverages.passos.toLocaleString('pt-BR')} passos · {watchAverages.bpm}{' '}
                  bpm
                </p>
              </div>
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                {(
                  [
                    { id: 'passos', label: 'Passos' },
                    { id: 'calorias', label: 'Kcal' },
                    { id: 'sono', label: 'Sono' },
                    { id: 'batimentos', label: 'BPM' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setChartMetric(m.id)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition cursor-pointer whitespace-nowrap shrink-0 ${
                      chartMetric === m.id
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {chartLogs.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Salve sua primeira leitura do relógio para ver o comparativo.
              </div>
            ) : (
              <div className="space-y-2.5 pt-1">
                {chartLogs.map((log) => {
                  const val = getChartValue(log);
                  const pct = Math.max(4, Math.min(100, Math.round((val / chartMaxValue) * 100)));
                  const barColor =
                    chartMetric === 'passos'
                      ? 'bg-emerald-500'
                      : chartMetric === 'calorias'
                        ? 'bg-orange-500'
                        : chartMetric === 'sono'
                          ? 'bg-indigo-500'
                          : 'bg-rose-500';
                  const formattedVal =
                    chartMetric === 'passos'
                      ? val.toLocaleString('pt-BR')
                      : chartMetric === 'calorias'
                        ? `${val} kcal`
                        : chartMetric === 'sono'
                          ? formatMinutesToHhMm(log.sonoMinutos)
                          : `${val} bpm`;
                  return (
                    <div key={log.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span className="text-slate-400">{formatDatePt(log.data)}</span>
                        <span className="text-slate-200 font-semibold">{formattedVal}</span>
                      </div>
                      <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800/80">
                        <div
                          className={`h-full ${barColor} rounded-full`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="xl:col-span-3 bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">Histórico Diário do Smartwatch</h4>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {sortedWatchLogs.length} registro{sortedWatchLogs.length === 1 ? '' : 's'}
              </span>
            </div>

            {sortedWatchLogs.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                Nenhum registro salvo ainda.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[560px]">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                      <th className="py-2 pr-3">Data</th>
                      <th className="py-2 px-2 text-right">Batimentos</th>
                      <th className="py-2 px-2 text-right">Passos</th>
                      <th className="py-2 px-2 text-right">Calorias</th>
                      <th className="py-2 px-2 text-right">Sono</th>
                      <th className="py-2 pl-2 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-xs font-mono tabular-nums">
                    {sortedWatchLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-800/30">
                        <td className="py-2.5 pr-3 text-white">
                          <div>{formatDatePt(log.data)}</div>
                          {log.observacoes && (
                            <div className="text-[11px] font-sans text-slate-400 truncate max-w-[180px]">
                              {log.observacoes}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right text-rose-300">
                          {log.batimentosMedio} bpm
                          {log.batimentosRepouso ? (
                            <span className="text-slate-500"> ({log.batimentosRepouso})</span>
                          ) : null}
                        </td>
                        <td className="py-2.5 px-2 text-right text-emerald-300">
                          {log.passos.toLocaleString('pt-BR')}
                        </td>
                        <td className="py-2.5 px-2 text-right text-orange-300">
                          {log.caloriasPerdidas} kcal
                        </td>
                        <td className="py-2.5 px-2 text-right text-indigo-300">
                          {formatMinutesToHhMm(log.sonoMinutos)}
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => loadWatchDateIntoForm(log.data)}
                              title="Editar leitura"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-400 hover:bg-slate-800 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteWatchLog(log)}
                              title="Excluir leitura"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // SECTION: Exercícios + Cronômetro de Descanso + Progressão de Carga
  const renderExercisesSection = () => {
    const timerPct =
      timerPresetSec > 0
        ? Math.max(0, Math.min(100, Math.round((timerRemainingSec / timerPresetSec) * 100)))
        : 0;

    return (
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">
                Exercícios que Devo Fazer & Cargas
              </h3>
              <p className="text-xs text-slate-400 font-mono tabular-nums">
                {completedExercisesCount} de {saudeData.exercicios.length} concluído(s) · Hoje é{' '}
                {todayWeekPt}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {completedExercisesCount > 0 && (
              <button
                type="button"
                onClick={handleResetExercises}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Resetar Treino</span>
              </button>
            )}
            <button
              type="button"
              onClick={openNewExModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Exercício</span>
            </button>
          </div>
        </div>

        {/* Cronômetro de Descanso Integrado */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
              <Timer className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-extrabold font-mono tabular-nums text-white">
                  {formatSecondsToMmSs(timerRemainingSec)}
                </span>
                <span className="text-xs text-slate-400">
                  {timerExerciseLabel
                    ? `Descanso · ${timerExerciseLabel}`
                    : 'Cronômetro de Descanso entre Séries'}
                </span>
              </div>
              <div className="w-48 sm:w-64 h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1.5">
                <div
                  className="h-full bg-cyan-500 transition-all"
                  style={{ width: `${timerPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[30, 60, 90, 120].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => startRestTimer(sec, timerExerciseLabel)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border transition cursor-pointer ${
                  timerPresetSec === sec && timerRunning
                    ? 'bg-cyan-600 border-cyan-500 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                {sec}s
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                if (timerRemainingSec === 0) setTimerRemainingSec(timerPresetSec);
                setTimerRunning((r) => !r);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{timerRunning ? 'Pausar' : 'Iniciar'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerRemainingSec(timerPresetSec);
                setTimerExerciseLabel('');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Zerar
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'pendentes', label: 'Pendentes' },
                { id: 'concluidos', label: 'Concluídos' },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setExStatusFilter(st.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 border ${
                  exStatusFilter === st.id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {st.label}
              </button>
            ))}

            <select
              value={exGroupFilter}
              onChange={(e) => setExGroupFilter(e.target.value as ExerciseGroup | 'todos')}
              aria-label="Filtrar grupo de exercício"
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="todos">Todos os grupos</option>
              {EXERCISE_GROUPS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>

            <select
              value={exDayFilter}
              onChange={(e) => setExDayFilter(e.target.value)}
              aria-label="Filtrar por dia da semana"
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="todos">Todos os dias</option>
              <option value="hoje">Somente Hoje ({todayWeekPt})</option>
              {DAYS_OF_WEEK.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full lg:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={exSearch}
              onChange={(e) => setExSearch(e.target.value)}
              placeholder="Buscar exercício..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Adição rápida */}
        <form
          onSubmit={handleQuickAddExercise}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 bg-slate-950/70 border border-slate-800 rounded-xl p-2.5"
        >
          <input
            type="text"
            value={quickExNome}
            onChange={(e) => setQuickExNome(e.target.value)}
            placeholder="Adicionar exercício rápido (ex: Rosca direta, Leg press)..."
            className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
          <select
            value={quickExGrupo}
            onChange={(e) => setQuickExGrupo(e.target.value as ExerciseGroup)}
            className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
          >
            {EXERCISE_GROUPS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={quickExSeries}
            onChange={(e) => setQuickExSeries(e.target.value)}
            placeholder="Séries / Tempo (3x12)"
            className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
          <input
            type="text"
            value={quickExCarga}
            onChange={(e) => setQuickExCarga(e.target.value)}
            placeholder="Carga (ex: 20 kg)"
            className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="lg:col-span-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 py-2 rounded-lg transition cursor-pointer whitespace-nowrap"
          >
            Incluir
          </button>
        </form>

        {/* Lista de exercícios */}
        {filteredExercises.length === 0 ? (
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 text-center space-y-2">
            <p className="text-sm text-slate-300 font-medium">
              Nenhum exercício encontrado para o filtro atual.
            </p>
            <p className="text-xs text-slate-500">
              Use o campo acima ou clique em Novo Exercício para montar sua rotina.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl overflow-hidden bg-slate-950/60">
            {filteredExercises.map((ex) => {
              const loadCount = ex.historicoCargas?.length || 0;
              return (
                <div
                  key={ex.id}
                  className="p-3.5 sm:px-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-900/50 transition"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggleExercise(ex.id)}
                      aria-label={ex.concluido ? 'Marcar como pendente' : 'Marcar como concluído'}
                      className={`mt-0.5 w-6 h-6 min-w-[24px] rounded-lg border flex items-center justify-center transition cursor-pointer ${
                        ex.concluido
                          ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                          : 'bg-slate-900 border-slate-700 text-transparent hover:border-blue-400'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold ${
                          ex.concluido ? 'line-through text-slate-400' : 'text-white'
                        }`}
                      >
                        {ex.nome}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400 mt-0.5">
                        <span>{GROUP_LABEL_MAP[ex.grupo]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-cyan-300">{ex.seriesReps}</span>
                        {ex.carga && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-300 font-mono tabular-nums">{ex.carga}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{ex.diasSemana.join(', ')}</span>
                        {ex.concluidoEm && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400 font-mono tabular-nums">
                              Feito em {ex.concluidoEm}
                            </span>
                          </>
                        )}
                      </div>
                      {ex.observacoes && (
                        <p className="text-xs text-slate-500 mt-1">{ex.observacoes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 self-end md:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => startRestTimer(timerPresetSec, ex.nome)}
                      className="px-2.5 py-1.5 rounded-lg bg-cyan-600/15 hover:bg-cyan-600/25 border border-cyan-500/30 text-xs text-cyan-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      title="Iniciar timer de descanso"
                    >
                      <Timer className="w-3.5 h-3.5" />
                      <span>{timerPresetSec}s</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openLoadModal(ex)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-600/15 hover:bg-amber-600/25 border border-amber-500/30 text-xs text-amber-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      title="Registrar e acompanhar progressão de carga"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Cargas{loadCount > 0 ? ` (${loadCount})` : ''}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditExModal(ex)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteExercise(ex)}
                      title="Excluir exercício"
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-800 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // SECTION: Esportes
  const renderSportsSection = () => (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white">
              Esportes Praticados & Agenda Semanal
            </h3>
            <p className="text-xs text-slate-400">
              O que você pratica, quais dias da semana, horário e duração
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openNewSportModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white transition cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Adicionar Esporte</span>
        </button>
      </div>

      {/* Grade da Semana */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {DAYS_OF_WEEK.map((day) => {
          const daySports = saudeData.esportes.filter((sp) => sp.diasSemana.includes(day));
          const isToday = day === todayWeekPt;
          return (
            <div
              key={day}
              className={`rounded-xl border p-3 space-y-2 ${
                isToday
                  ? 'bg-amber-500/10 border-amber-500/40'
                  : 'bg-slate-950/70 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-bold ${isToday ? 'text-amber-300' : 'text-slate-300'}`}>
                  {day}
                </span>
                {isToday && (
                  <span className="text-[10px] font-semibold text-amber-400">Hoje</span>
                )}
              </div>
              {daySports.length === 0 ? (
                <p className="text-[11px] text-slate-600">Descanso</p>
              ) : (
                <div className="space-y-1.5">
                  {daySports.map((sp) => (
                    <div key={`${day}-${sp.id}`} className="text-[11px] leading-tight">
                      <p className="font-semibold text-white truncate">{sp.esporte}</p>
                      <p className="text-slate-400 font-mono tabular-nums">
                        {sp.horario} · {sp.duracaoMin}m
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Lista detalhada dos esportes */}
      {saudeData.esportes.length === 0 ? (
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 text-center space-y-2">
          <p className="text-sm text-slate-300 font-medium">Nenhum esporte cadastrado ainda.</p>
          <button
            type="button"
            onClick={openNewSportModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Cadastrar Primeiro Esporte</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {saudeData.esportes.map((sp) => (
            <div
              key={sp.id}
              className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-bold text-white">{sp.esporte}</h4>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      sp.intensidade === 'alta'
                        ? 'text-rose-400'
                        : sp.intensidade === 'moderada'
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                    }`}
                  >
                    Intensidade {INTENSITY_LABEL_MAP[sp.intensidade]}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1 text-slate-200">
                    <Calendar className="w-3.5 h-3.5 text-amber-400" />
                    {sp.diasSemana.join(', ')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    {sp.horario} ({sp.duracaoMin} min)
                  </span>
                  {sp.local && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{sp.local}</span>
                    </>
                  )}
                </div>
                {sp.observacoes && <p className="text-xs text-slate-500">{sp.observacoes}</p>}
                {sp.ultimaPratica && (
                  <p className="text-[11px] text-emerald-400 font-mono tabular-nums">
                    Última prática: {sp.ultimaPratica}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={() => handleMarkSportPracticed(sp)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Praticado hoje</span>
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditSportModal(sp)}
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                    title="Editar esporte"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSport(sp)}
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-800 text-slate-400 hover:text-rose-400 cursor-pointer"
                    title="Excluir esporte"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <section className="space-y-5 sm:space-y-6">
      {/* Cabeçalho */}
      <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-slate-900/60 border border-slate-800/60 p-4 sm:p-6 rounded-2xl shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
            <HeartPulse className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-rose-400">
              Perfil Pessoal · {currentAdmin?.nome || 'Utilizador'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">Saúde</h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => {
              setPesagemForm({
                data: todayIso,
                peso: String(saudeData.pesoAtual),
                nota: '',
              });
              setPesagemModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Registrar Peso</span>
          </button>
          <button
            type="button"
            onClick={openNewMedidaModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>Nova Medida</span>
          </button>
          <button
            type="button"
            onClick={openPerfilModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Perfil e Metas</span>
          </button>
        </div>
      </header>

      {/* Navegação interna da aba */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: 'geral', label: 'Visão Geral' },
            { id: 'nutricao', label: 'Água & Alimentação' },
            { id: 'medidas', label: 'Medidas & Gráficos' },
            { id: 'exercicios', label: `Exercícios (${saudeData.exercicios.length})` },
            { id: 'esportes', label: `Esportes (${saudeData.esportes.length})` },
            { id: 'smartwatch', label: 'Smartwatch' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSection(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 border ${
              section === tab.id
                ? 'bg-rose-600 border-rose-500 text-white shadow-sm'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Resumo Biométrico (4 cards principais) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card Peso & Meta */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Peso Atual / Meta</span>
            <Scale className="w-4 h-4 text-rose-400" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-extrabold text-white font-mono tabular-nums">
              {saudeData.pesoAtual.toFixed(1)} kg
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              Meta: {saudeData.pesoMeta.toFixed(1)} kg
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-rose-500 transition-all"
              style={{ width: `${weightProgressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
            <span>
              {Math.abs(pesoDiffMeta) < 0.15
                ? 'Meta atingida'
                : pesoDiffMeta > 0
                  ? `Faltam -${pesoDiffMeta.toFixed(1)} kg`
                  : `Faltam +${Math.abs(pesoDiffMeta).toFixed(1)} kg`}
            </span>
            <span className="text-rose-400 font-semibold">{weightProgressPct}%</span>
          </div>
        </div>

        {/* Card Altura & IMC */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Altura & IMC</span>
            <Ruler className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-extrabold text-white font-mono tabular-nums">
              {alturaM.toFixed(2)} m
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              IMC: <strong className="text-white">{imc.toFixed(1)}</strong>
            </span>
          </div>
          <p className={`text-xs font-semibold ${imcInfo.colorClass}`}>{imcInfo.label}</p>
          <p className="text-[11px] text-slate-500 font-mono tabular-nums">
            Faixa ideal: {pesoSaudavelMin.toFixed(1)}–{pesoSaudavelMax.toFixed(1)} kg
          </p>
        </div>

        {/* Card Idade & Zonas Cardíacas */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Idade & Frequência Máx.</span>
            <Activity className="w-4 h-4 text-amber-400" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-extrabold text-white font-mono tabular-nums">
              {saudeData.idade} anos
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              FC Máx: <strong className="text-white">{fcMax} bpm</strong>
            </span>
          </div>
          <p className="text-xs text-amber-300 font-mono tabular-nums">
            Zona aeróbica: {fcZonaMin}–{fcZonaMax} bpm
          </p>
          <p className="text-[11px] text-slate-500">Cálculo estimado (220 - idade)</p>
        </div>

        {/* Card Resumo Smartwatch */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              Smartwatch ({todayOrLatestWatch ? formatDatePt(todayOrLatestWatch.data) : 'Hoje'})
            </span>
            <Watch className="w-4 h-4 text-cyan-400" />
          </div>
          {todayOrLatestWatch ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs font-mono tabular-nums">
              <div className="text-slate-300">
                <span className="text-rose-400 font-semibold">
                  {todayOrLatestWatch.batimentosMedio}
                </span>{' '}
                bpm
              </div>
              <div className="text-slate-300">
                <span className="text-emerald-400 font-semibold">
                  {todayOrLatestWatch.passos.toLocaleString('pt-BR')}
                </span>{' '}
                passos
              </div>
              <div className="text-slate-300">
                <span className="text-orange-400 font-semibold">
                  {todayOrLatestWatch.caloriasPerdidas}
                </span>{' '}
                kcal
              </div>
              <div className="text-slate-300">
                <span className="text-indigo-400 font-semibold">
                  {formatMinutesToHhMm(todayOrLatestWatch.sonoMinutos)}
                </span>{' '}
                sono
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Sem leituras registradas ainda.</p>
          )}
          <button
            type="button"
            onClick={() => setSection('smartwatch')}
            className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer"
          >
            Atualizar leitura do relógio →
          </button>
        </div>
      </div>

      {/* Conteúdo por Sub-seção */}
      {section === 'geral' && (
        <div className="space-y-6">
          {renderNutritionSection()}
          {renderSmartwatchSection()}
          {renderExercisesSection()}
          {renderSportsSection()}
          {renderMeasurementsSection()}

          {/* Histórico de Pesagem */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Award className="w-5 h-5 text-rose-400" />
                <div>
                  <h3 className="text-base font-bold text-white">Histórico de Pesagem</h3>
                  <p className="text-xs text-slate-400">
                    Peso inicial: {saudeData.pesoInicial.toFixed(1)} kg · Atual:{' '}
                    {saudeData.pesoAtual.toFixed(1)} kg · Meta: {saudeData.pesoMeta.toFixed(1)} kg
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPesagemForm({
                    data: todayIso,
                    peso: String(saudeData.pesoAtual),
                    nota: '',
                  });
                  setPesagemModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nova Pesagem</span>
              </button>
            </div>

            {sortedPesoHistorico.length === 0 ? (
              <p className="text-xs text-slate-500">Nenhuma pesagem registrada.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[420px]">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                      <th className="py-2 pr-3">Data</th>
                      <th className="py-2 px-3 text-right">Peso</th>
                      <th className="py-2 px-3 text-right">Variação</th>
                      <th className="py-2 px-3">Observação</th>
                      <th className="py-2 pl-2 text-right">Remover</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-xs font-mono tabular-nums">
                    {sortedPesoHistorico.map((entry, idx) => {
                      const prev = sortedPesoHistorico[idx + 1];
                      const diff = prev ? entry.peso - prev.peso : 0;
                      return (
                        <tr key={entry.id} className="hover:bg-slate-800/30">
                          <td className="py-2 pr-3 text-slate-200">{formatDatePt(entry.data)}</td>
                          <td className="py-2 px-3 text-right font-semibold text-white">
                            {entry.peso.toFixed(1)} kg
                          </td>
                          <td
                            className={`py-2 px-3 text-right ${
                              !prev || Math.abs(diff) < 0.05
                                ? 'text-slate-500'
                                : diff < 0
                                  ? 'text-emerald-400'
                                  : 'text-amber-400'
                            }`}
                          >
                            {!prev ? '—' : `${diff > 0 ? '+' : ''}${diff.toFixed(1)} kg`}
                          </td>
                          <td className="py-2 px-3 font-sans text-slate-400">
                            {entry.nota || '—'}
                          </td>
                          <td className="py-2 pl-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeletePesagem(entry.id)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {section === 'nutricao' && renderNutritionSection()}
      {section === 'medidas' && renderMeasurementsSection()}
      {section === 'smartwatch' && renderSmartwatchSection()}
      {section === 'exercicios' && renderExercisesSection()}
      {section === 'esportes' && renderSportsSection()}

      {/* MODAL PERFIL E METAS */}
      {perfilModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSavePerfil}
            className="bg-slate-900 border border-slate-800 w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Perfil Biométrico & Metas</h3>
              <button
                type="button"
                onClick={() => setPerfilModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Peso Atual (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={perfilForm.pesoAtual}
                  onChange={(e) => setPerfilForm({ ...perfilForm, pesoAtual: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Quanto Quero Ter (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={perfilForm.pesoMeta}
                  onChange={(e) => setPerfilForm({ ...perfilForm, pesoMeta: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Peso Inicial (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={perfilForm.pesoInicial}
                  onChange={(e) => setPerfilForm({ ...perfilForm, pesoInicial: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Altura (cm)
                </label>
                <input
                  type="number"
                  required
                  value={perfilForm.alturaCm}
                  onChange={(e) => setPerfilForm({ ...perfilForm, alturaCm: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Idade (anos)
                </label>
                <input
                  type="number"
                  required
                  value={perfilForm.idade}
                  onChange={(e) => setPerfilForm({ ...perfilForm, idade: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Modelo do Relógio
                </label>
                <input
                  type="text"
                  value={perfilForm.relogioNome}
                  onChange={(e) => setPerfilForm({ ...perfilForm, relogioNome: e.target.value })}
                  placeholder="Ex: Galaxy Watch, Apple Watch"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3 grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Meta Diária de Passos
                </label>
                <input
                  type="number"
                  value={perfilForm.metaPassos}
                  onChange={(e) => setPerfilForm({ ...perfilForm, metaPassos: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Meta Gasto Relógio (kcal)
                </label>
                <input
                  type="number"
                  value={perfilForm.metaCalorias}
                  onChange={(e) => setPerfilForm({ ...perfilForm, metaCalorias: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-orange-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Meta de Sono (Horas)
                </label>
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={perfilForm.metaSonoH}
                  onChange={(e) => setPerfilForm({ ...perfilForm, metaSonoH: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Meta de Sono (Minutos)
                </label>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={perfilForm.metaSonoM}
                  onChange={(e) => setPerfilForm({ ...perfilForm, metaSonoM: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Meta de Água (ml)
                </label>
                <input
                  type="number"
                  min={500}
                  max={10000}
                  value={perfilForm.metaAguaMl}
                  onChange={(e) => setPerfilForm({ ...perfilForm, metaAguaMl: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Tamanho do Copo (ml)
                </label>
                <input
                  type="number"
                  min={50}
                  max={1500}
                  value={perfilForm.tamanhoCopoMl}
                  onChange={(e) =>
                    setPerfilForm({ ...perfilForm, tamanhoCopoMl: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Meta Calórica Ingerida
                </label>
                <input
                  type="number"
                  min={500}
                  max={8000}
                  value={perfilForm.metaCaloriasIngeridas}
                  onChange={(e) =>
                    setPerfilForm({ ...perfilForm, metaCaloriasIngeridas: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPerfilModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                Salvar Perfil
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL NOVA PESAGEM */}
      {pesagemModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleAddPesagem}
            className="bg-slate-900 border border-slate-800 w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Registrar Pesagem</h3>
              <button
                type="button"
                onClick={() => setPesagemModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">Data</label>
              <input
                type="date"
                required
                value={pesagemForm.data}
                onChange={(e) => setPesagemForm({ ...pesagemForm, data: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Peso (kg)
              </label>
              <input
                type="number"
                step="0.1"
                required
                autoFocus
                value={pesagemForm.peso}
                onChange={(e) => setPesagemForm({ ...pesagemForm, peso: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Observação (opcional)
              </label>
              <input
                type="text"
                value={pesagemForm.nota}
                onChange={(e) => setPesagemForm({ ...pesagemForm, nota: e.target.value })}
                placeholder="Ex: Em jejum pela manhã"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPesagemModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                Salvar Pesagem
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL MEDIDAS CORPORAIS */}
      {medidaModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveMedida}
            className="bg-slate-900 border border-slate-800 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Registrar Medidas Corporais</h3>
              <button
                type="button"
                onClick={() => setMedidaModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Data</label>
                <input
                  type="date"
                  required
                  value={medidaForm.data}
                  onChange={(e) => setMedidaForm({ ...medidaForm, data: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Peso (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={medidaForm.pesoKg}
                  onChange={(e) => setMedidaForm({ ...medidaForm, pesoKg: e.target.value })}
                  placeholder="Ex: 78.0"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Cintura (cm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={medidaForm.cinturaCm}
                  onChange={(e) => setMedidaForm({ ...medidaForm, cinturaCm: e.target.value })}
                  placeholder="Ex: 84"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Braço (cm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={medidaForm.bracoCm}
                  onChange={(e) => setMedidaForm({ ...medidaForm, bracoCm: e.target.value })}
                  placeholder="Ex: 34"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Perna / Coxa (cm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={medidaForm.pernaCm}
                  onChange={(e) => setMedidaForm({ ...medidaForm, pernaCm: e.target.value })}
                  placeholder="Ex: 56"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  % de Gordura
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={medidaForm.gorduraPct}
                  onChange={(e) => setMedidaForm({ ...medidaForm, gorduraPct: e.target.value })}
                  placeholder="Ex: 19.5"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Observação (opcional)
              </label>
              <input
                type="text"
                value={medidaForm.nota}
                onChange={(e) => setMedidaForm({ ...medidaForm, nota: e.target.value })}
                placeholder="Ex: Avaliação física mensal"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMedidaModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                Salvar Medidas
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL PROGRESSÃO DE CARGA POR APARELHO/EXERCÍCIO */}
      {activeLoadExercise && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-amber-400">Progressão de Carga</p>
                <h3 className="text-lg font-bold text-white">{activeLoadExercise.nome}</h3>
              </div>
              <button
                type="button"
                onClick={() => setLoadModalExId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddLoadEntry} className="space-y-3 bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Data</label>
                  <input
                    type="date"
                    required
                    value={loadForm.data}
                    onChange={(e) => setLoadForm({ ...loadForm, data: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Carga (kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    autoFocus
                    value={loadForm.cargaKg}
                    onChange={(e) => setLoadForm({ ...loadForm, cargaKg: e.target.value })}
                    placeholder="Ex: 25"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Séries/Reps</label>
                  <input
                    type="text"
                    value={loadForm.reps}
                    onChange={(e) => setLoadForm({ ...loadForm, reps: e.target.value })}
                    placeholder="3x12"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={loadForm.nota}
                  onChange={(e) => setLoadForm({ ...loadForm, nota: e.target.value })}
                  placeholder="Observação (ex: aumentei 5kg hoje)"
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  Registrar
                </button>
              </div>
            </form>

            {/* Histórico de cargas */}
            {(() => {
              const hist = [...(activeLoadExercise.historicoCargas || [])].sort((a, b) =>
                b.data.localeCompare(a.data)
              );
              if (hist.length === 0) {
                return (
                  <p className="text-xs text-slate-400 text-center py-3">
                    Nenhuma carga registrada ainda para este exercício.
                  </p>
                );
              }
              const maxKg = Math.max(...hist.map((h) => h.cargaKg));
              const oldestKg = hist[hist.length - 1].cargaKg;
              const diffKg = hist[0].cargaKg - oldestKg;
              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400">
                    <span>
                      Recorde: <strong className="text-amber-400">{maxKg} kg</strong>
                    </span>
                    <span>
                      Evolução:{' '}
                      <strong className={diffKg >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                        {diffKg >= 0 ? '+' : ''}
                        {diffKg.toFixed(1)} kg
                      </strong>
                    </span>
                  </div>
                  <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl bg-slate-950/70 max-h-56 overflow-y-auto">
                    {hist.map((item) => (
                      <div
                        key={item.id}
                        className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 font-mono tabular-nums">
                            <span className="text-slate-400">{formatDatePt(item.data)}</span>
                            <span className="font-bold text-amber-300">{item.cargaTexto}</span>
                            {item.reps && <span className="text-cyan-300">{item.reps}</span>}
                          </div>
                          {item.nota && <p className="text-slate-500 truncate">{item.nota}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteLoadEntry(item.id)}
                          className="p-1 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* MODAL EXERCÍCIO */}
      {exModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveExModal}
            className="bg-slate-900 border border-slate-800 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {editingExId !== null ? 'Editar Exercício' : 'Novo Exercício'}
              </h3>
              <button
                type="button"
                onClick={() => setExModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Nome do Exercício
              </label>
              <input
                type="text"
                required
                autoFocus
                value={exForm.nome}
                onChange={(e) => setExForm({ ...exForm, nome: e.target.value })}
                placeholder="Ex: Supino reto, Esteira, Agachamento..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Grupo
                </label>
                <select
                  value={exForm.grupo}
                  onChange={(e) => setExForm({ ...exForm, grupo: e.target.value as ExerciseGroup })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  {EXERCISE_GROUPS.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Séries / Tempo
                </label>
                <input
                  type="text"
                  value={exForm.seriesReps}
                  onChange={(e) => setExForm({ ...exForm, seriesReps: e.target.value })}
                  placeholder="3x12 ou 30 min"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Carga / Ritmo
                </label>
                <input
                  type="text"
                  value={exForm.carga}
                  onChange={(e) => setExForm({ ...exForm, carga: e.target.value })}
                  placeholder="Ex: 20 kg"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
                Dias para fazer
              </label>
              <div className="flex flex-wrap gap-1.5">
                {DAYS_OF_WEEK.map((day) => {
                  const active = exForm.diasSemana.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setExForm((prev) => ({
                          ...prev,
                          diasSemana: active
                            ? prev.diasSemana.filter((d) => d !== day)
                            : [...prev.diasSemana, day],
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                        active
                          ? 'bg-blue-600 border-blue-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Observações
              </label>
              <input
                type="text"
                value={exForm.observacoes}
                onChange={(e) => setExForm({ ...exForm, observacoes: e.target.value })}
                placeholder="Descanso, postura, metas..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
              >
                Salvar Exercício
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL ESPORTE */}
      {sportModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveSportModal}
            className="bg-slate-900 border border-slate-800 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {editingSportId !== null ? 'Editar Esporte' : 'Adicionar Esporte Praticado'}
              </h3>
              <button
                type="button"
                onClick={() => setSportModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Esporte / Atividade
              </label>
              <input
                type="text"
                required
                autoFocus
                value={sportForm.esporte}
                onChange={(e) => setSportForm({ ...sportForm, esporte: e.target.value })}
                placeholder="Ex: Futebol, Corrida, Natação, Ciclismo, Luta..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
                Quando pratico (Dias da Semana)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {DAYS_OF_WEEK.map((day) => {
                  const active = sportForm.diasSemana.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setSportForm((prev) => ({
                          ...prev,
                          diasSemana: active
                            ? prev.diasSemana.filter((d) => d !== day)
                            : [...prev.diasSemana, day],
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                        active
                          ? 'bg-amber-600 border-amber-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Horário
                </label>
                <input
                  type="time"
                  value={sportForm.horario}
                  onChange={(e) => setSportForm({ ...sportForm, horario: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Duração (min)
                </label>
                <input
                  type="number"
                  min={5}
                  max={480}
                  value={sportForm.duracaoMin}
                  onChange={(e) => setSportForm({ ...sportForm, duracaoMin: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Intensidade
                </label>
                <select
                  value={sportForm.intensidade}
                  onChange={(e) =>
                    setSportForm({
                      ...sportForm,
                      intensidade: e.target.value as HealthSport['intensidade'],
                    })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="leve">Leve</option>
                  <option value="moderada">Moderada</option>
                  <option value="alta">Alta</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Local / Clube (opcional)
              </label>
              <input
                type="text"
                value={sportForm.local}
                onChange={(e) => setSportForm({ ...sportForm, local: e.target.value })}
                placeholder="Ex: Academia, Parque, Quadra..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Observações
              </label>
              <input
                type="text"
                value={sportForm.observacoes}
                onChange={(e) => setSportForm({ ...sportForm, observacoes: e.target.value })}
                placeholder="Equipamentos, hidratação, ritmo..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSportModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white cursor-pointer"
              >
                Salvar Esporte
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
