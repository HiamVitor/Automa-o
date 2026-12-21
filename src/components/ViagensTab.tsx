import React, { useMemo, useState } from 'react';
import {
  Plane,
  Plus,
  Trash2,
  Pencil,
  CalendarHeart,
  Luggage,
  ShieldCheck,
  MapPin,
  RotateCcw,
  CheckCircle2,
  Circle,
  Cake,
  PartyPopper,
  Sparkles,
  X,
  Clock,
} from 'lucide-react';
import { DEFAULT_PACKING_TEMPLATE, DEFAULT_TRAVEL_CHECKLIST } from '../data/defaultTravelData';
import type {
  ImportantDateItem,
  ImportantDateType,
  PackingItem,
  TravelChecklistItem,
  TripItem,
  TripItineraryItem,
} from '../types';

export type ViagensSubTab = 'viagens' | 'modo-viagem' | 'datas';

interface ViagensTabProps {
  tripsList: TripItem[];
  travelModeActive: boolean;
  travelChecklist: TravelChecklistItem[];
  importantDates: ImportantDateItem[];
  initialSubTab?: ViagensSubTab;
  onSaveTrips: (next: TripItem[]) => void;
  onToggleTravelMode: (active: boolean) => void;
  onSaveTravelChecklist: (next: TravelChecklistItem[]) => void;
  onSaveImportantDates: (next: ImportantDateItem[]) => void;
  onRequestConfirm: (message: string, onConfirm: () => void) => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

export function getDaysUntilDate(isoDate: string, recurringAnnual: boolean): {
  days: number;
  nextDateStr: string;
} {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return { days: 9999, nextDateStr: isoDate };
  }
  const [y, m, d] = parts;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target = new Date(recurringAnnual ? today.getFullYear() : y, m - 1, d);
  if (recurringAnnual && target < today) {
    target = new Date(today.getFullYear() + 1, m - 1, d);
  }
  const days = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  const nextDateStr = target.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  return { days, nextDateStr };
}

function formatDateBr(iso: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export const ViagensTab: React.FC<ViagensTabProps> = ({
  tripsList,
  travelModeActive,
  travelChecklist,
  importantDates,
  initialSubTab = 'viagens',
  onSaveTrips,
  onToggleTravelMode,
  onSaveTravelChecklist,
  onSaveImportantDates,
  onRequestConfirm,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<ViagensSubTab>(initialSubTab);

  // Trip form state
  const [tripModalOpen, setTripModalOpen] = useState(false);
  const [editingTripId, setEditingTripId] = useState<number | null>(null);
  const [destino, setDestino] = useState('');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [hospedagem, setHospedagem] = useState('');
  const [endereco, setEndereco] = useState('');
  const [reserva, setReserva] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [status, setStatus] = useState<TripItem['status']>('planejada');

  const [selectedTripId, setSelectedTripId] = useState<number | null>(
    () => tripsList[0]?.id ?? null
  );
  const [newPackingName, setNewPackingName] = useState('');
  const [newPackingCat, setNewPackingCat] = useState('Roupas');
  const [newItinDay, setNewItinDay] = useState('');
  const [newItinTime, setNewItinTime] = useState('');
  const [newItinText, setNewItinText] = useState('');

  // Departure checklist (Modo Viagem)
  const [newCheckName, setNewCheckName] = useState('');
  const [newCheckCat, setNewCheckCat] = useState('Segurança');

  // Important Dates state
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [editingDateId, setEditingDateId] = useState<number | null>(null);
  const [dateTitle, setDateTitle] = useState('');
  const [dateValue, setDateValue] = useState('');
  const [dateType, setDateType] = useState<ImportantDateType>('aniversario');
  const [dateRecurring, setDateRecurring] = useState(true);
  const [dateNotes, setDateNotes] = useState('');

  const selectedTrip = useMemo(
    () => tripsList.find((t) => t.id === selectedTripId) || tripsList[0] || null,
    [tripsList, selectedTripId]
  );

  const openAddTrip = () => {
    setEditingTripId(null);
    setDestino('');
    setDataInicio('');
    setDataFim('');
    setHospedagem('');
    setEndereco('');
    setReserva('');
    setObservacoes('');
    setStatus('planejada');
    setTripModalOpen(true);
  };

  const openEditTrip = (trip: TripItem) => {
    setEditingTripId(trip.id);
    setDestino(trip.destino);
    setDataInicio(trip.dataInicio);
    setDataFim(trip.dataFim);
    setHospedagem(trip.hospedagem || '');
    setEndereco(trip.endereco || '');
    setReserva(trip.reserva || '');
    setObservacoes(trip.observacoes || '');
    setStatus(trip.status);
    setTripModalOpen(true);
  };

  const handleSaveTripForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDestino = destino.trim();
    if (!cleanDestino) return;

    if (editingTripId !== null) {
      const next = tripsList.map((t) =>
        t.id === editingTripId
          ? {
              ...t,
              destino: cleanDestino,
              dataInicio,
              dataFim,
              hospedagem: hospedagem.trim() || undefined,
              endereco: endereco.trim() || undefined,
              reserva: reserva.trim() || undefined,
              observacoes: observacoes.trim() || undefined,
              status,
            }
          : t
      );
      onSaveTrips(next);
      onNotify('Viagem atualizada!', 'success');
    } else {
      const novo: TripItem = {
        id: Date.now(),
        destino: cleanDestino,
        dataInicio,
        dataFim,
        hospedagem: hospedagem.trim() || undefined,
        endereco: endereco.trim() || undefined,
        reserva: reserva.trim() || undefined,
        observacoes: observacoes.trim() || undefined,
        status,
        roteiro: [],
        mala: DEFAULT_PACKING_TEMPLATE.map((item, idx) => ({
          ...item,
          id: Date.now() + idx + 1,
          empacotado: false,
        })),
      };
      onSaveTrips([novo, ...tripsList]);
      setSelectedTripId(novo.id);
      onNotify('Viagem criada com checklist de mala padrão!', 'success');
    }
    setTripModalOpen(false);
  };

  const updateTrip = (tripId: number, updater: (trip: TripItem) => TripItem) => {
    onSaveTrips(tripsList.map((t) => (t.id === tripId ? updater(t) : t)));
  };

  const handleAddPackingItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTrip || !newPackingName.trim()) return;
    const item: PackingItem = {
      id: Date.now(),
      nome: newPackingName.trim(),
      categoria: newPackingCat.trim() || 'Outros',
      empacotado: false,
    };
    updateTrip(selectedTrip.id, (t) => ({ ...t, mala: [...t.mala, item] }));
    setNewPackingName('');
  };

  const handleAddItineraryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTrip || !newItinText.trim()) return;
    const item: TripItineraryItem = {
      id: Date.now(),
      dia: newItinDay.trim() || 'Dia 1',
      horario: newItinTime.trim() || undefined,
      atividade: newItinText.trim(),
    };
    updateTrip(selectedTrip.id, (t) => ({ ...t, roteiro: [...t.roteiro, item] }));
    setNewItinText('');
    setNewItinTime('');
  };

  // Modo Viagem progress
  const travelDoneCount = travelChecklist.filter((c) => c.feito).length;
  const travelPct =
    travelChecklist.length > 0 ? Math.round((travelDoneCount / travelChecklist.length) * 100) : 0;

  const groupedChecklist = useMemo(() => {
    const map = new Map<string, TravelChecklistItem[]>();
    for (const item of travelChecklist) {
      const cat = item.categoria || 'Geral';
      const arr = map.get(cat) || [];
      arr.push(item);
      map.set(cat, arr);
    }
    return Array.from(map.entries());
  }, [travelChecklist]);

  // Sorted important dates
  const sortedDates = useMemo(() => {
    return importantDates
      .map((item) => ({
        item,
        ...getDaysUntilDate(item.data, item.recorrenteAnual),
      }))
      .sort((a, b) => a.days - b.days);
  }, [importantDates]);

  const openAddDate = () => {
    setEditingDateId(null);
    setDateTitle('');
    setDateValue('');
    setDateType('aniversario');
    setDateRecurring(true);
    setDateNotes('');
    setDateModalOpen(true);
  };

  const openEditDate = (item: ImportantDateItem) => {
    setEditingDateId(item.id);
    setDateTitle(item.titulo);
    setDateValue(item.data);
    setDateType(item.tipo);
    setDateRecurring(item.recorrenteAnual);
    setDateNotes(item.notas || '');
    setDateModalOpen(true);
  };

  const handleSaveDateForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateTitle.trim() || !dateValue) return;
    if (editingDateId !== null) {
      onSaveImportantDates(
        importantDates.map((d) =>
          d.id === editingDateId
            ? {
                ...d,
                titulo: dateTitle.trim(),
                data: dateValue,
                tipo: dateType,
                recorrenteAnual: dateRecurring,
                notas: dateNotes.trim() || undefined,
              }
            : d
        )
      );
      onNotify('Data atualizada!', 'success');
    } else {
      const novo: ImportantDateItem = {
        id: Date.now(),
        titulo: dateTitle.trim(),
        data: dateValue,
        tipo: dateType,
        recorrenteAnual: dateRecurring,
        notas: dateNotes.trim() || undefined,
      };
      onSaveImportantDates([...importantDates, novo]);
      onNotify('Data cadastrada!', 'success');
    }
    setDateModalOpen(false);
  };

  return (
    <section className="space-y-5 sm:space-y-6">
      <header className="bg-slate-900/60 border border-slate-800/60 p-4 sm:p-6 rounded-2xl backdrop-blur-md shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] sm:text-xs uppercase tracking-widest text-teal-400 font-bold">
            Planejamento &amp; Família
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Viagens, Modo Viagem &amp; Datas
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('viagens')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'viagens'
                ? 'bg-teal-600 border-teal-500 text-white'
                : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Plane className="w-3.5 h-3.5" />
            <span>Viagens &amp; Mala</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('modo-viagem')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'modo-viagem'
                ? 'bg-amber-600 border-amber-500 text-white'
                : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Modo Viagem</span>
            {travelModeActive && (
              <span className="w-2 h-2 rounded-full bg-emerald-400" title="Ativo" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('datas')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'datas'
                ? 'bg-pink-600 border-pink-500 text-white'
                : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <CalendarHeart className="w-3.5 h-3.5" />
            <span>Aniversários &amp; Datas</span>
          </button>
        </div>
      </header>

      {/* SUB-ABA: VIAGENS & MALA */}
      {subTab === 'viagens' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              Guarde destino, hospedagem, reservas, roteiro e checklist reutilizável de mala.
            </p>
            <button
              type="button"
              onClick={openAddTrip}
              className="bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl inline-flex items-center gap-2 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Viagem</span>
            </button>
          </div>

          {tripsList.length === 0 ? (
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-8 text-center space-y-3">
              <Plane className="w-10 h-10 text-teal-400/70 mx-auto" />
              <p className="text-sm font-semibold text-white">Nenhuma viagem planejada ainda</p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Crie sua primeira viagem para acompanhar reservas, endereço do hotel, roteiro diário e lista de mala pronta.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Lista de viagens */}
              <div className="space-y-3">
                {tripsList.map((trip) => {
                  const active = selectedTrip?.id === trip.id;
                  const packed = trip.mala.filter((m) => m.empacotado).length;
                  const startInfo = trip.dataInicio
                    ? getDaysUntilDate(trip.dataInicio, false)
                    : null;
                  return (
                    <button
                      key={trip.id}
                      type="button"
                      onClick={() => setSelectedTripId(trip.id)}
                      className={`w-full text-left p-4 rounded-2xl border transition cursor-pointer space-y-2 ${
                        active
                          ? 'bg-teal-950/40 border-teal-500/50 shadow-lg'
                          : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-white truncate">{trip.destino}</h3>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                            trip.status === 'em_viagem'
                              ? 'bg-amber-500/20 text-amber-300'
                              : trip.status === 'concluida'
                                ? 'bg-slate-700/60 text-slate-300'
                                : 'bg-teal-500/20 text-teal-300'
                          }`}
                        >
                          {trip.status === 'em_viagem'
                            ? 'Em viagem'
                            : trip.status === 'concluida'
                              ? 'Concluída'
                              : 'Planejada'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">
                        {formatDateBr(trip.dataInicio)} → {formatDateBr(trip.dataFim)}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Luggage className="w-3.5 h-3.5 text-teal-400" />
                          {packed}/{trip.mala.length} na mala
                        </span>
                        {startInfo && startInfo.days >= 0 && trip.status === 'planejada' && (
                          <span className="text-teal-300 font-semibold">
                            {startInfo.days === 0 ? 'É hoje!' : `Faltam ${startInfo.days}d`}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Detalhes da viagem selecionada */}
              {selectedTrip && (
                <div className="lg:col-span-2 space-y-5">
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <h3 className="text-xl font-bold text-white break-words">
                          {selectedTrip.destino}
                        </h3>
                        <p className="text-xs text-slate-400">
                          {formatDateBr(selectedTrip.dataInicio)} até {formatDateBr(selectedTrip.dataFim)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditTrip(selectedTrip)}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 cursor-pointer"
                          title="Editar viagem"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onRequestConfirm(
                              `Mover a viagem "${selectedTrip.destino}" para a Lixeira?`,
                              () => {
                                onSaveTrips(tripsList.filter((t) => t.id !== selectedTrip.id));
                                setSelectedTripId(null);
                              }
                            )
                          }
                          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-rose-400 cursor-pointer"
                          title="Excluir viagem"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
                        <span className="text-slate-500 font-semibold uppercase text-[10px]">
                          Hospedagem
                        </span>
                        <p className="text-slate-200">{selectedTrip.hospedagem || 'Não informado'}</p>
                      </div>
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
                        <span className="text-slate-500 font-semibold uppercase text-[10px]">
                          Código / Reserva
                        </span>
                        <p className="text-slate-200 font-mono break-all">
                          {selectedTrip.reserva || 'Não informado'}
                        </p>
                      </div>
                      {selectedTrip.endereco && (
                        <div className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-start gap-2">
                          <MapPin className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                          <p className="text-slate-200 break-words">{selectedTrip.endereco}</p>
                        </div>
                      )}
                      {selectedTrip.observacoes && (
                        <div className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-300">
                          {selectedTrip.observacoes}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Roteiro */}
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
                    <h4 className="text-base font-bold text-white flex items-center gap-2">
                      <Clock className="w-4 h-4 text-cyan-400" />
                      <span>Roteiro da Viagem</span>
                    </h4>
                    <form onSubmit={handleAddItineraryItem} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        value={newItinDay}
                        onChange={(e) => setNewItinDay(e.target.value)}
                        placeholder="Dia (ex: Dia 1)"
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
                      />
                      <input
                        type="text"
                        value={newItinTime}
                        onChange={(e) => setNewItinTime(e.target.value)}
                        placeholder="Hora (ex: 10:00)"
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
                      />
                      <input
                        type="text"
                        value={newItinText}
                        onChange={(e) => setNewItinText(e.target.value)}
                        placeholder="Passeio ou atividade..."
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
                      />
                      <button
                        type="submit"
                        className="bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold px-3 py-2 rounded-xl cursor-pointer"
                      >
                        + Adicionar
                      </button>
                    </form>
                    {selectedTrip.roteiro.length === 0 ? (
                      <p className="text-xs text-slate-500">Nenhuma atividade adicionada ao roteiro.</p>
                    ) : (
                      <div className="space-y-2">
                        {selectedTrip.roteiro.map((r) => (
                          <div
                            key={r.id}
                            className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="text-cyan-400 font-semibold mr-2">
                                {r.dia}
                                {r.horario ? ` · ${r.horario}` : ''}
                              </span>
                              <span className="text-slate-200">{r.atividade}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                updateTrip(selectedTrip.id, (t) => ({
                                  ...t,
                                  roteiro: t.roteiro.filter((x) => x.id !== r.id),
                                }))
                              }
                              className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Checklist de Mala */}
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-base font-bold text-white flex items-center gap-2">
                        <Luggage className="w-4 h-4 text-teal-400" />
                        <span>Checklist de Mala</span>
                      </h4>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            updateTrip(selectedTrip.id, (t) => ({
                              ...t,
                              mala: t.mala.map((m) => ({ ...m, empacotado: false })),
                            }));
                            onNotify('Mala desmarcada para reutilizar!', 'info');
                          }}
                          className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Resetar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const existing = new Set(
                              selectedTrip.mala.map((m) => m.nome.trim().toLowerCase())
                            );
                            const extras = DEFAULT_PACKING_TEMPLATE.filter(
                              (d) => !existing.has(d.nome.trim().toLowerCase())
                            ).map((d, idx) => ({ ...d, id: Date.now() + idx, empacotado: false }));
                            if (extras.length === 0) {
                              onNotify('Todos os itens padrão já estão na lista.', 'info');
                              return;
                            }
                            updateTrip(selectedTrip.id, (t) => ({ ...t, mala: [...t.mala, ...extras] }));
                            onNotify(`${extras.length} itens padrão adicionados!`, 'success');
                          }}
                          className="text-xs px-2.5 py-1.5 rounded-lg bg-teal-600/20 hover:bg-teal-600/30 border border-teal-500/30 text-teal-300 cursor-pointer"
                        >
                          + Lista padrão
                        </button>
                      </div>
                    </div>

                    <form onSubmit={handleAddPackingItem} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        value={newPackingName}
                        onChange={(e) => setNewPackingName(e.target.value)}
                        placeholder="Item para levar..."
                        className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                      />
                      <input
                        type="text"
                        value={newPackingCat}
                        onChange={(e) => setNewPackingCat(e.target.value)}
                        placeholder="Categoria"
                        className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                      />
                      <button
                        type="submit"
                        className="bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold px-3 py-2 rounded-xl cursor-pointer"
                      >
                        + Incluir
                      </button>
                    </form>

                    <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                      {selectedTrip.mala.map((item) => (
                        <div
                          key={item.id}
                          className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 text-xs transition ${
                            item.empacotado
                              ? 'bg-emerald-950/25 border-emerald-500/25'
                              : 'bg-slate-950 border-slate-800'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              updateTrip(selectedTrip.id, (t) => ({
                                ...t,
                                mala: t.mala.map((m) =>
                                  m.id === item.id ? { ...m, empacotado: !m.empacotado } : m
                                ),
                              }))
                            }
                            className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                          >
                            {item.empacotado ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-600 shrink-0" />
                            )}
                            <span
                              className={`truncate ${
                                item.empacotado ? 'line-through text-slate-500' : 'text-slate-200'
                              }`}
                            >
                              {item.nome}
                            </span>
                            <span className="text-[10px] text-slate-500 shrink-0 hidden sm:inline">
                              · {item.categoria}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateTrip(selectedTrip.id, (t) => ({
                                ...t,
                                mala: t.mala.filter((m) => m.id !== item.id),
                              }))
                            }
                            className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SUB-ABA: MODO VIAGEM (CHECKLIST DE SAÍDA) */}
      {subTab === 'modo-viagem' && (
        <div className="space-y-5">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-amber-400" />
                  <span>Checklist de Saída de Casa</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Confira gás, água, tomadas, janelas, lixo, plantas e luzes antes de sair.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !travelModeActive;
                  onToggleTravelMode(next);
                  onNotify(
                    next
                      ? 'Modo Viagem ativado! Um aviso aparecerá na Tela Inicial.'
                      : 'Modo Viagem desativado.',
                    'success'
                  );
                }}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  travelModeActive
                    ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                }`}
              >
                {travelModeActive ? 'Modo Viagem ATIVO · Desativar' : 'Ativar Modo Viagem'}
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-300">
                <span>
                  Progresso: {travelDoneCount} de {travelChecklist.length} itens conferidos
                </span>
                <span className="font-mono font-bold text-amber-400">{travelPct}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all duration-300"
                  style={{ width: `${travelPct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onSaveTravelChecklist(travelChecklist.map((c) => ({ ...c, feito: false })));
                  onNotify('Checklist zerado para a próxima saída!', 'info');
                }}
                className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Desmarcar tudo</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onRequestConfirm('Restaurar a lista padrão de saída?', () => {
                    onSaveTravelChecklist(
                      DEFAULT_TRAVEL_CHECKLIST.map((item, idx) => ({
                        ...item,
                        id: Date.now() + idx,
                      }))
                    );
                    onNotify('Lista padrão restaurada!', 'success');
                  })
                }
                className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                Restaurar padrão
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCheckName.trim()) return;
                onSaveTravelChecklist([
                  ...travelChecklist,
                  {
                    id: Date.now(),
                    nome: newCheckName.trim(),
                    categoria: newCheckCat.trim() || 'Casa',
                    feito: false,
                  },
                ]);
                setNewCheckName('');
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2"
            >
              <input
                type="text"
                value={newCheckName}
                onChange={(e) => setNewCheckName(e.target.value)}
                placeholder="Novo item (ex: Alimentar peixes)..."
                className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
              <input
                type="text"
                value={newCheckCat}
                onChange={(e) => setNewCheckCat(e.target.value)}
                placeholder="Categoria"
                className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                className="bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold px-3.5 py-2 rounded-xl cursor-pointer"
              >
                + Adicionar
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {groupedChecklist.map(([cat, items]) => (
              <div
                key={cat}
                className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2.5"
              >
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400">{cat}</h4>
                <div className="space-y-1.5">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 text-xs ${
                        item.feito
                          ? 'bg-emerald-950/25 border-emerald-500/25'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onSaveTravelChecklist(
                            travelChecklist.map((c) =>
                              c.id === item.id ? { ...c, feito: !c.feito } : c
                            )
                          )
                        }
                        className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                      >
                        {item.feito ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-600 shrink-0" />
                        )}
                        <span
                          className={
                            item.feito ? 'line-through text-slate-500' : 'text-slate-200'
                          }
                        >
                          {item.nome}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSaveTravelChecklist(travelChecklist.filter((c) => c.id !== item.id))
                        }
                        className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-ABA: ANIVERSÁRIOS & DATAS */}
      {subTab === 'datas' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              Aniversários da família, eventos e feriados com contagem regressiva automática.
            </p>
            <button
              type="button"
              onClick={openAddDate}
              className="bg-pink-600 hover:bg-pink-500 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl inline-flex items-center gap-2 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Data</span>
            </button>
          </div>

          {sortedDates.length === 0 ? (
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-8 text-center space-y-3">
              <CalendarHeart className="w-10 h-10 text-pink-400/70 mx-auto" />
              <p className="text-sm font-semibold text-white">Nenhuma data cadastrada</p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Adicione aniversários e datas especiais para acompanhar quantos dias faltam direto aqui e na Tela Inicial.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedDates.map(({ item, days, nextDateStr }) => {
                const isToday = days === 0;
                const isSoon = days > 0 && days <= 7;
                const isPast = days < 0;
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 ${
                      isToday
                        ? 'bg-pink-950/35 border-pink-500/50 shadow-lg'
                        : isSoon
                          ? 'bg-amber-950/20 border-amber-500/40'
                          : 'bg-slate-900/80 border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`p-2 rounded-xl border shrink-0 ${
                            item.tipo === 'aniversario'
                              ? 'bg-pink-500/10 border-pink-500/20 text-pink-400'
                              : item.tipo === 'feriado'
                                ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                                : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                          }`}
                        >
                          {item.tipo === 'aniversario' ? (
                            <Cake className="w-4 h-4" />
                          ) : item.tipo === 'feriado' ? (
                            <Sparkles className="w-4 h-4" />
                          ) : (
                            <PartyPopper className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-white truncate">{item.titulo}</h4>
                          <p className="text-[11px] text-slate-400">
                            {nextDateStr}
                            {item.recorrenteAnual ? ' · Anual' : ''}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${
                          isToday
                            ? 'bg-pink-600 text-white'
                            : isSoon
                              ? 'bg-amber-500/20 text-amber-300'
                              : isPast
                                ? 'bg-slate-800 text-slate-400'
                                : 'bg-slate-800 text-slate-200'
                        }`}
                      >
                        {isToday
                          ? 'É hoje!'
                          : isPast
                            ? `Há ${Math.abs(days)}d`
                            : `${days}d`}
                      </span>
                    </div>

                    {item.notas && (
                      <p className="text-xs text-slate-300 bg-slate-950/70 border border-slate-800/80 rounded-lg px-2.5 py-1.5">
                        {item.notas}
                      </p>
                    )}

                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditDate(item)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 cursor-pointer"
                        title="Editar"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSaveImportantDates(importantDates.filter((d) => d.id !== item.id))
                        }
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-rose-400 cursor-pointer"
                        title="Mover para Lixeira"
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
      )}

      {/* MODAL VIAGEM */}
      {tripModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-lg font-bold text-white">
                {editingTripId ? 'Editar Viagem' : 'Nova Viagem'}
              </h3>
              <button
                type="button"
                onClick={() => setTripModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTripForm} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                  Destino
                </label>
                <input
                  type="text"
                  required
                  value={destino}
                  onChange={(e) => setDestino(e.target.value)}
                  placeholder="Ex: Gramado - RS"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-teal-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                    Data de Ida
                  </label>
                  <input
                    type="date"
                    value={dataInicio}
                    onChange={(e) => setDataInicio(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                    Data de Volta
                  </label>
                  <input
                    type="date"
                    value={dataFim}
                    onChange={(e) => setDataFim(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                    Hospedagem
                  </label>
                  <input
                    type="text"
                    value={hospedagem}
                    onChange={(e) => setHospedagem(e.target.value)}
                    placeholder="Hotel / Airbnb"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                    Código da Reserva
                  </label>
                  <input
                    type="text"
                    value={reserva}
                    onChange={(e) => setReserva(e.target.value)}
                    placeholder="Ex: #AB12CD"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                  Endereço da Hospedagem
                </label>
                <input
                  type="text"
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                  placeholder="Rua, número, cidade..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TripItem['status'])}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                >
                  <option value="planejada">Planejada</option>
                  <option value="em_viagem">Em viagem</option>
                  <option value="concluida">Concluída</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                  Observações
                </label>
                <textarea
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  rows={2}
                  placeholder="Check-in, horário de voo, dicas..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTripModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold cursor-pointer"
                >
                  Salvar Viagem
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DATA IMPORTANTE */}
      {dateModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-lg font-bold text-white">
                {editingDateId ? 'Editar Data' : 'Nova Data Importante'}
              </h3>
              <button
                type="button"
                onClick={() => setDateModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveDateForm} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                  Nome / Evento
                </label>
                <input
                  type="text"
                  required
                  value={dateTitle}
                  onChange={(e) => setDateTitle(e.target.value)}
                  placeholder="Ex: Aniversário da Mãe"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-pink-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                    Data
                  </label>
                  <input
                    type="date"
                    required
                    value={dateValue}
                    onChange={(e) => setDateValue(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                    Tipo
                  </label>
                  <select
                    value={dateType}
                    onChange={(e) => setDateType(e.target.value as ImportantDateType)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
                  >
                    <option value="aniversario">Aniversário</option>
                    <option value="evento">Evento</option>
                    <option value="feriado">Feriado</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2.5 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={dateRecurring}
                  onChange={(e) => setDateRecurring(e.target.checked)}
                  className="w-4 h-4 accent-pink-500 cursor-pointer"
                />
                <span className="text-slate-200 font-medium">Repetir todos os anos</span>
              </label>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                  Observações
                </label>
                <input
                  type="text"
                  value={dateNotes}
                  onChange={(e) => setDateNotes(e.target.value)}
                  placeholder="Ideia de presente, local..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDateModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-semibold cursor-pointer"
                >
                  Salvar Data
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
