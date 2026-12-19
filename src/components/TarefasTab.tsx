import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Download,
  LayoutGrid,
  ListPlus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_TAREFAS,
  FREQUENCIAS_SUGERIDAS,
  SUBCATEGORIAS_TAREFAS,
} from '../data/defaultTarefas';
import { ColumnFilterHeader, type ColumnFilterOption } from './ColumnFilterHeader';
import type { AdminUser, TaskCategory, TaskItem } from '../types';

const TASK_CATEGORIES: {
  id: TaskCategory;
  label: string;
}[] = [
  { id: 'diaria', label: 'Rotina Diária' },
  { id: 'semanal_quinzenal', label: 'Semanal / Quinzenal' },
  { id: 'mensal_sazonal', label: 'Mensal / Sazonal' },
];

type SortColumn =
  | 'nome'
  | 'categoria'
  | 'subcategoria'
  | 'frequencia'
  | 'responsavel'
  | 'prioridade'
  | 'observacoes'
  | 'ultimaExecucao'
  | 'status'
  | 'default';

interface TarefasTabProps {
  tarefasList: TaskItem[];
  listaPadrao: TaskItem[];
  adminsList: AdminUser[];
  onSaveTarefas: (next: TaskItem[]) => void;
  onSaveListaPadrao: (next: TaskItem[]) => void;
  onToggleTarefa: (id: number) => void;
  onRequestConfirm: (message: string, onConfirm: () => void) => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

interface SpreadsheetRowProps {
  index: number;
  item: TaskItem;
  isSelected: boolean;
  onToggleSelect: (id: number) => void;
  onToggleTarefa: (id: number) => void;
  onUpdateField: (id: number, patch: Partial<TaskItem>) => void;
  onEditModal: (item: TaskItem) => void;
  onDelete: (item: TaskItem) => void;
}

const SpreadsheetRow: React.FC<SpreadsheetRowProps> = ({
  index,
  item,
  isSelected,
  onToggleSelect,
  onToggleTarefa,
  onUpdateField,
  onEditModal,
  onDelete,
}) => {
  const [draftNome, setDraftNome] = useState(item.nome);
  const [draftSubcat, setDraftSubcat] = useState(item.subcategoria || '');
  const [draftFreq, setDraftFreq] = useState(item.frequencia || '');
  const [draftResp, setDraftResp] = useState(item.responsavel || '');
  const [draftObs, setDraftObs] = useState(item.observacoes || '');

  useEffect(() => {
    setDraftNome(item.nome);
  }, [item.nome]);

  useEffect(() => {
    setDraftSubcat(item.subcategoria || '');
  }, [item.subcategoria]);

  useEffect(() => {
    setDraftFreq(item.frequencia || '');
  }, [item.frequencia]);

  useEffect(() => {
    setDraftResp(item.responsavel || '');
  }, [item.responsavel]);

  useEffect(() => {
    setDraftObs(item.observacoes || '');
  }, [item.observacoes]);

  const commitNome = () => {
    const clean = draftNome.trim();
    if (!clean) {
      setDraftNome(item.nome);
      return;
    }
    if (clean !== item.nome) {
      onUpdateField(item.id, { nome: clean });
    }
  };

  const commitSubcat = () => {
    const clean = draftSubcat.trim();
    const nextVal = clean || undefined;
    if (nextVal !== item.subcategoria) {
      onUpdateField(item.id, { subcategoria: nextVal });
    }
  };

  const commitFreq = () => {
    const clean = draftFreq.trim();
    const nextVal = clean || undefined;
    if (nextVal !== item.frequencia) {
      onUpdateField(item.id, { frequencia: nextVal });
    }
  };

  const commitResp = () => {
    const clean = draftResp.trim();
    const nextVal = clean || undefined;
    if (nextVal !== item.responsavel) {
      onUpdateField(item.id, { responsavel: nextVal });
    }
  };

  const commitObs = () => {
    const clean = draftObs.trim();
    const nextVal = clean || undefined;
    if (nextVal !== item.observacoes) {
      onUpdateField(item.id, { observacoes: nextVal });
    }
  };

  const handleEnterCommit = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      setDraftNome(item.nome);
      setDraftSubcat(item.subcategoria || '');
      setDraftFreq(item.frequencia || '');
      setDraftResp(item.responsavel || '');
      setDraftObs(item.observacoes || '');
      e.currentTarget.blur();
    }
  };

  const isUrgente = item.prioridade === 'urgente' && !item.concluida;

  return (
    <tr
      className={`group border-b border-slate-800/90 transition-colors ${
        isSelected
          ? 'bg-cyan-500/15 hover:bg-cyan-500/20'
          : item.concluida
            ? 'bg-slate-950/50 text-slate-500 hover:bg-slate-900/50'
            : index % 2 === 0
              ? 'bg-slate-900/55 hover:bg-slate-800/55'
              : 'bg-slate-900/30 hover:bg-slate-800/55'
      }`}
    >
      {/* Linha # (Clicável para selecionar) */}
      <td className="w-11 p-0 border-r border-slate-800/80 bg-slate-950/40 select-none">
        <button
          type="button"
          onClick={() => onToggleSelect(item.id)}
          aria-pressed={isSelected}
          aria-label={`Selecionar linha ${index + 1}`}
          title={isSelected ? 'Desmarcar linha' : 'Clique para selecionar linha'}
          className={`w-full h-9 flex items-center justify-center font-mono text-[11px] tabular-nums cursor-pointer transition ${
            isSelected
              ? 'bg-cyan-600 text-white font-bold'
              : 'text-slate-400 hover:bg-slate-800 hover:text-white'
          }`}
        >
          {isSelected ? <Check className="w-3.5 h-3.5" /> : index + 1}
        </button>
      </td>

      {/* Status */}
      <td className="w-28 px-1.5 py-1 border-r border-slate-800/80">
        <button
          type="button"
          onClick={() => onToggleTarefa(item.id)}
          aria-pressed={item.concluida}
          className={`w-full flex items-center gap-1.5 px-2 py-1 rounded text-xs font-semibold cursor-pointer transition whitespace-nowrap ${
            item.concluida
              ? 'text-emerald-400 hover:bg-emerald-500/10'
              : 'text-amber-300 hover:bg-amber-500/10'
          }`}
          title={item.concluida ? 'Marcar como pendente' : 'Marcar como concluída'}
        >
          {item.concluida ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Circle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{item.concluida ? 'Concluída' : 'Pendente'}</span>
        </button>
      </td>

      {/* Tarefa */}
      <td className="min-w-[220px] p-0 border-r border-slate-800/80">
        <input
          type="text"
          value={draftNome}
          onChange={(e) => setDraftNome(e.target.value)}
          onBlur={commitNome}
          onKeyDown={handleEnterCommit}
          aria-label={`Tarefa linha ${index + 1}`}
          className={`w-full h-9 px-3 bg-transparent text-sm font-medium focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500 ${
            item.concluida ? 'line-through text-slate-500' : 'text-white'
          }`}
        />
      </td>

      {/* Rotina (Categoria) */}
      <td className="w-40 p-0 border-r border-slate-800/80">
        <select
          value={item.categoria}
          onChange={(e) =>
            onUpdateField(item.id, { categoria: e.target.value as TaskCategory })
          }
          aria-label={`Rotina linha ${index + 1}`}
          className={`w-full h-9 px-2 bg-transparent text-xs font-medium focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500 cursor-pointer ${
            item.concluida ? 'text-slate-500' : 'text-slate-200'
          }`}
        >
          {TASK_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id} className="bg-slate-950 text-white">
              {c.label}
            </option>
          ))}
        </select>
      </td>

      {/* Cômodo / Área (Subcategoria) */}
      <td className="w-48 p-0 border-r border-slate-800/80">
        <input
          type="text"
          list={`task-subcats-${item.categoria}`}
          value={draftSubcat}
          onChange={(e) => setDraftSubcat(e.target.value)}
          onBlur={commitSubcat}
          onKeyDown={handleEnterCommit}
          placeholder="Cômodo / Área..."
          aria-label={`Cômodo linha ${index + 1}`}
          className={`w-full h-9 px-2.5 bg-transparent text-xs placeholder:text-slate-600 focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500 ${
            item.concluida ? 'text-slate-500' : 'text-cyan-200/90'
          }`}
        />
      </td>

      {/* Frequência */}
      <td className="w-32 p-0 border-r border-slate-800/80">
        <input
          type="text"
          list="task-frequencias"
          value={draftFreq}
          onChange={(e) => setDraftFreq(e.target.value)}
          onBlur={commitFreq}
          onKeyDown={handleEnterCommit}
          placeholder="—"
          aria-label={`Frequência linha ${index + 1}`}
          className={`w-full h-9 px-2.5 bg-transparent text-xs placeholder:text-slate-600 focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500 ${
            item.concluida ? 'text-slate-500' : 'text-slate-300'
          }`}
        />
      </td>

      {/* Responsável */}
      <td className="w-32 p-0 border-r border-slate-800/80">
        <input
          type="text"
          list="task-responsaveis"
          value={draftResp}
          onChange={(e) => setDraftResp(e.target.value)}
          onBlur={commitResp}
          onKeyDown={handleEnterCommit}
          placeholder="—"
          aria-label={`Responsável linha ${index + 1}`}
          className={`w-full h-9 px-2.5 bg-transparent text-xs placeholder:text-slate-600 focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500 ${
            item.concluida ? 'text-slate-500' : 'text-slate-200'
          }`}
        />
      </td>

      {/* Prioridade */}
      <td className="w-24 p-0 border-r border-slate-800/80">
        <select
          value={item.prioridade || 'normal'}
          onChange={(e) =>
            onUpdateField(item.id, {
              prioridade: e.target.value as 'normal' | 'urgente',
            })
          }
          aria-label={`Prioridade linha ${index + 1}`}
          className={`w-full h-9 px-2 bg-transparent text-xs font-semibold focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500 cursor-pointer ${
            item.concluida
              ? 'text-slate-500'
              : isUrgente
                ? 'text-rose-400'
                : 'text-slate-300'
          }`}
        >
          <option value="normal" className="bg-slate-950 text-slate-200">
            Normal
          </option>
          <option value="urgente" className="bg-slate-950 text-rose-400">
            Urgente
          </option>
        </select>
      </td>

      {/* Detalhes / Observações */}
      <td className="min-w-[200px] p-0 border-r border-slate-800/80">
        <input
          type="text"
          value={draftObs}
          onChange={(e) => setDraftObs(e.target.value)}
          onBlur={commitObs}
          onKeyDown={handleEnterCommit}
          placeholder="—"
          title={draftObs || undefined}
          aria-label={`Detalhes linha ${index + 1}`}
          className={`w-full h-9 px-3 bg-transparent text-xs placeholder:text-slate-600 focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500 ${
            item.concluida ? 'text-slate-500' : 'text-slate-300'
          }`}
        />
      </td>

      {/* Última Execução */}
      <td className="w-32 px-2.5 py-1 text-[11px] font-mono tabular-nums text-slate-400 border-r border-slate-800/80 whitespace-nowrap select-none">
        {item.concluidaEm || '—'}
      </td>

      {/* Ações */}
      <td className="w-18 px-1.5 py-1 text-center">
        <div className="flex items-center justify-center gap-0.5">
          <button
            type="button"
            onClick={() => onEditModal(item)}
            className="p-1.5 text-slate-400 hover:text-amber-400 cursor-pointer transition"
            title="Editar detalhes"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(item)}
            className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer transition"
            title="Excluir tarefa"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
};

interface MobileTarefaCardProps {
  index: number;
  item: TaskItem;
  isSelected: boolean;
  onToggleSelect: (id: number) => void;
  onToggleTarefa: (id: number) => void;
  onEditModal: (item: TaskItem) => void;
  onDelete: (item: TaskItem) => void;
}

const MobileTarefaCard: React.FC<MobileTarefaCardProps> = ({
  index,
  item,
  isSelected,
  onToggleSelect,
  onToggleTarefa,
  onEditModal,
  onDelete,
}) => {
  const catLabel =
    TASK_CATEGORIES.find((c) => c.id === item.categoria)?.label || item.categoria;
  const isUrgente = item.prioridade === 'urgente' && !item.concluida;

  return (
    <div
      className={`rounded-2xl border p-4 space-y-3 transition-colors ${
        isSelected
          ? 'bg-cyan-500/15 border-cyan-500/50'
          : item.concluida
            ? 'bg-slate-950/60 border-slate-800/80 opacity-80'
            : 'bg-slate-900/90 border-slate-800'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onToggleSelect(item.id)}
            aria-pressed={isSelected}
            aria-label={`Selecionar tarefa ${index + 1}`}
            className={`w-7 h-7 shrink-0 rounded-lg border flex items-center justify-center font-mono text-[11px] tabular-nums cursor-pointer transition ${
              isSelected
                ? 'bg-cyan-600 border-cyan-500 text-white font-bold'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            {isSelected ? <Check className="w-3.5 h-3.5" /> : index + 1}
          </button>

          <div className="min-w-0">
            <button
              type="button"
              onClick={() => onToggleTarefa(item.id)}
              className={`text-left font-bold text-sm leading-snug break-words cursor-pointer ${
                item.concluida ? 'line-through text-slate-400' : 'text-white'
              }`}
            >
              {item.nome}
            </button>
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px]">
              <span className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-slate-300 font-medium">
                {catLabel}
              </span>
              {item.subcategoria && (
                <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/25 text-cyan-200">
                  {item.subcategoria}
                </span>
              )}
              {item.frequencia && (
                <span className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-slate-300">
                  {item.frequencia}
                </span>
              )}
              {item.responsavel && (
                <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-500/25 text-indigo-300">
                  {item.responsavel}
                </span>
              )}
              {isUrgente && (
                <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-400 font-semibold">
                  Urgente
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onToggleTarefa(item.id)}
            aria-pressed={item.concluida}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
              item.concluida
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
            }`}
          >
            {item.concluida ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <Circle className="w-3.5 h-3.5" />
            )}
            <span>{item.concluida ? 'Concluída' : 'Pendente'}</span>
          </button>
          <button
            type="button"
            onClick={() => onEditModal(item)}
            className="p-2 text-slate-400 hover:text-amber-400 cursor-pointer"
            title="Editar tarefa"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(item)}
            className="p-2 text-slate-400 hover:text-rose-400 cursor-pointer"
            title="Excluir tarefa"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {(item.observacoes || item.concluidaEm) && (
        <div className="bg-slate-950/70 rounded-xl px-3 py-2 border border-slate-800/70 space-y-1 text-[11px]">
          {item.observacoes && <p className="text-slate-300 leading-relaxed">{item.observacoes}</p>}
          {item.concluidaEm && (
            <p className="text-slate-500 font-mono tabular-nums">
              Última execução: {item.concluidaEm}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export const TarefasTab: React.FC<TarefasTabProps> = ({
  tarefasList,
  listaPadrao,
  adminsList,
  onSaveTarefas,
  onSaveListaPadrao,
  onToggleTarefa,
  onRequestConfirm,
  onNotify,
}) => {
  const [catFilter, setCatFilter] = useState<'todas' | TaskCategory>('todas');
  const [subcatFilter, setSubcatFilter] = useState<string>('todas');
  const [statusFilter, setStatusFilter] = useState<'todas' | 'pendentes' | 'concluidas'>('todas');
  const [nomeFilter, setNomeFilter] = useState<string>('todas');
  const [freqFilter, setFreqFilter] = useState<string>('todas');
  const [respFilter, setRespFilter] = useState<string>('todas');
  const [prioridadeFilter, setPrioridadeFilter] = useState<'todas' | 'normal' | 'urgente'>('todas');
  const [obsFilter, setObsFilter] = useState<string>('todas');
  const [execFilter, setExecFilter] = useState<string>('todas');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortCol, setSortCol] = useState<SortColumn>('default');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches
      ? 'cards'
      : 'table'
  );
  const [manualViewSet, setManualViewSet] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    if (manualViewSet || typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => {
      setViewMode(e.matches ? 'cards' : 'table');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [manualViewSet]);

  // Nova linha rápida estilo Excel (inicia em branco)
  const [newNome, setNewNome] = useState('');
  const [newCat, setNewCat] = useState<TaskCategory | ''>('');
  const [newSubcat, setNewSubcat] = useState('');
  const [newFreq, setNewFreq] = useState('');
  const [newResp, setNewResp] = useState('');
  const [newPrioridade, setNewPrioridade] = useState<'normal' | 'urgente' | ''>('');
  const [newObs, setNewObs] = useState('');

  // Modal de edição/inclusão completa
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState<TaskCategory>('diaria');
  const [subcategoria, setSubcategoria] = useState('');
  const [frequencia, setFrequencia] = useState('');
  const [responsavel, setResponsavel] = useState('');
  const [prioridade, setPrioridade] = useState<'normal' | 'urgente'>('normal');
  const [observacoes, setObservacoes] = useState('');

  // Modal de edição da Lista Padrão (por categoria + auto-save)
  const [padraoModalOpen, setPadraoModalOpen] = useState(false);
  const [padraoCatFilter, setPadraoCatFilter] = useState<'todas' | TaskCategory>('todas');
  const [draftPadrao, setDraftPadrao] = useState<TaskItem[]>([]);
  const [padraoNewNome, setPadraoNewNome] = useState('');
  const [padraoNewCat, setPadraoNewCat] = useState<TaskCategory>('diaria');
  const [padraoNewSubcat, setPadraoNewSubcat] = useState('');
  const [padraoNewObs, setPadraoNewObs] = useState('');
  const [padraoLastSavedAt, setPadraoLastSavedAt] = useState<string>('');

  const availableSubcategories = useMemo(() => {
    const set = new Set<string>();
    if (catFilter !== 'todas') {
      for (const s of SUBCATEGORIAS_TAREFAS[catFilter]) {
        set.add(s);
      }
    }
    for (const item of tarefasList) {
      if (catFilter !== 'todas' && item.categoria !== catFilter) continue;
      const sub = item.subcategoria?.trim();
      if (sub) set.add(sub);
    }
    return Array.from(set);
  }, [tarefasList, catFilter]);

  const summary = useMemo(() => {
    let pendentes = 0;
    let concluidas = 0;
    for (const item of tarefasList) {
      if (item.concluida) {
        concluidas += 1;
      } else {
        pendentes += 1;
      }
    }
    const total = tarefasList.length;
    const progress = total > 0 ? Math.round((concluidas / total) * 100) : 0;
    return {
      total,
      pendentes,
      concluidas,
      progress,
    };
  }, [tarefasList]);

  const columnFilterOptions = useMemo(() => {
    const scope =
      catFilter === 'todas'
        ? tarefasList
        : tarefasList.filter((item) => item.categoria === catFilter);

    const namesSet = new Set<string>();
    const freqSet = new Set<string>();
    let hasEmptyFreq = false;
    const respSet = new Set<string>();
    let hasEmptyResp = false;
    const obsSet = new Set<string>();
    let hasWithObs = false;
    let hasNoObs = false;
    const execSet = new Set<string>();
    let hasWithExec = false;
    let hasNoExec = false;

    for (const item of scope) {
      if (item.nome.trim()) namesSet.add(item.nome.trim());

      const f = item.frequencia?.trim();
      if (f) freqSet.add(f);
      else hasEmptyFreq = true;

      const r = item.responsavel?.trim();
      if (r) respSet.add(r);
      else hasEmptyResp = true;

      const obs = item.observacoes?.trim();
      if (obs) {
        hasWithObs = true;
        obsSet.add(obs);
      } else {
        hasNoObs = true;
      }

      const ex = item.concluidaEm?.trim();
      if (ex) {
        hasWithExec = true;
        execSet.add(ex);
      } else {
        hasNoExec = true;
      }
    }

    const nomeOpts: ColumnFilterOption[] = Array.from(namesSet)
      .sort((a, b) => a.localeCompare(b, 'pt-BR'))
      .map((n) => ({ value: n, label: n }));

    const freqOpts: ColumnFilterOption[] = [];
    if (hasEmptyFreq) freqOpts.push({ value: '__SEM__', label: '(Sem frequência)' });
    for (const f of Array.from(freqSet).sort((a, b) => a.localeCompare(b, 'pt-BR'))) {
      freqOpts.push({ value: f, label: f });
    }

    const respOpts: ColumnFilterOption[] = [];
    if (hasEmptyResp) respOpts.push({ value: '__SEM__', label: '(Sem responsável)' });
    for (const r of Array.from(respSet).sort((a, b) => a.localeCompare(b, 'pt-BR'))) {
      respOpts.push({ value: r, label: r });
    }

    const obsOpts: ColumnFilterOption[] = [];
    if (hasWithObs) obsOpts.push({ value: '__COM__', label: '(Com detalhes)' });
    if (hasNoObs) obsOpts.push({ value: '__SEM__', label: '(Sem detalhes)' });
    for (const o of Array.from(obsSet).sort((a, b) => a.localeCompare(b, 'pt-BR'))) {
      obsOpts.push({ value: o, label: o });
    }

    const execOpts: ColumnFilterOption[] = [];
    if (hasWithExec) execOpts.push({ value: '__COM__', label: '(Executadas)' });
    if (hasNoExec) execOpts.push({ value: '__SEM__', label: '(Sem registro)' });
    for (const ex of Array.from(execSet).sort((a, b) => b.localeCompare(a, 'pt-BR'))) {
      execOpts.push({ value: ex, label: ex });
    }

    return { nomeOpts, freqOpts, respOpts, obsOpts, execOpts };
  }, [tarefasList, catFilter]);

  const hasAnyActiveFilter =
    catFilter !== 'todas' ||
    subcatFilter !== 'todas' ||
    statusFilter !== 'todas' ||
    nomeFilter !== 'todas' ||
    freqFilter !== 'todas' ||
    respFilter !== 'todas' ||
    prioridadeFilter !== 'todas' ||
    obsFilter !== 'todas' ||
    execFilter !== 'todas' ||
    searchTerm.trim().length > 0;

  const clearAllFilters = () => {
    setCatFilter('todas');
    setSubcatFilter('todas');
    setStatusFilter('todas');
    setNomeFilter('todas');
    setFreqFilter('todas');
    setRespFilter('todas');
    setPrioridadeFilter('todas');
    setObsFilter('todas');
    setExecFilter('todas');
    setSearchTerm('');
  };

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = tarefasList.filter((item) => {
      if (catFilter !== 'todas' && item.categoria !== catFilter) return false;
      if (subcatFilter !== 'todas' && (item.subcategoria || '').trim() !== subcatFilter) {
        return false;
      }
      if (statusFilter === 'pendentes' && item.concluida) return false;
      if (statusFilter === 'concluidas' && !item.concluida) return false;
      if (nomeFilter !== 'todas' && item.nome.trim() !== nomeFilter) return false;
      if (freqFilter !== 'todas') {
        const f = (item.frequencia || '').trim();
        if (freqFilter === '__SEM__' ? f !== '' : f !== freqFilter) return false;
      }
      if (respFilter !== 'todas') {
        const r = (item.responsavel || '').trim();
        if (respFilter === '__SEM__' ? r !== '' : r !== respFilter) return false;
      }
      if (prioridadeFilter !== 'todas' && (item.prioridade || 'normal') !== prioridadeFilter) {
        return false;
      }
      if (obsFilter !== 'todas') {
        const obs = (item.observacoes || '').trim();
        if (obsFilter === '__COM__' && !obs) return false;
        else if (obsFilter === '__SEM__' && obs) return false;
        else if (obsFilter !== '__COM__' && obsFilter !== '__SEM__' && obs !== obsFilter) {
          return false;
        }
      }
      if (execFilter !== 'todas') {
        const ex = (item.concluidaEm || '').trim();
        if (execFilter === '__COM__' && !ex) return false;
        else if (execFilter === '__SEM__' && ex) return false;
        else if (execFilter !== '__COM__' && execFilter !== '__SEM__' && ex !== execFilter) {
          return false;
        }
      }
      if (q) {
        const hit =
          item.nome.toLowerCase().includes(q) ||
          (item.subcategoria || '').toLowerCase().includes(q) ||
          (item.frequencia || '').toLowerCase().includes(q) ||
          (item.responsavel || '').toLowerCase().includes(q) ||
          (item.observacoes || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortCol === 'default') {
        if (a.concluida !== b.concluida) return a.concluida ? 1 : -1;
        if (a.prioridade === 'urgente' && b.prioridade !== 'urgente') return -1;
        if (a.prioridade !== 'urgente' && b.prioridade === 'urgente') return 1;
        const aSeeded = a.id >= 20000 && a.id < 100000;
        const bSeeded = b.id >= 20000 && b.id < 100000;
        if (aSeeded && bSeeded) return a.id - b.id;
        return b.id - a.id;
      }
      const mult = sortDir === 'asc' ? 1 : -1;
      if (sortCol === 'nome') {
        return a.nome.localeCompare(b.nome, 'pt-BR') * mult;
      }
      if (sortCol === 'categoria') {
        return a.categoria.localeCompare(b.categoria, 'pt-BR') * mult;
      }
      if (sortCol === 'subcategoria') {
        return (a.subcategoria || '').localeCompare(b.subcategoria || '', 'pt-BR') * mult;
      }
      if (sortCol === 'frequencia') {
        return (a.frequencia || '').localeCompare(b.frequencia || '', 'pt-BR') * mult;
      }
      if (sortCol === 'responsavel') {
        return (a.responsavel || '').localeCompare(b.responsavel || '', 'pt-BR') * mult;
      }
      if (sortCol === 'prioridade') {
        const pa = a.prioridade === 'urgente' ? 1 : 0;
        const pb = b.prioridade === 'urgente' ? 1 : 0;
        return (pa - pb) * mult;
      }
      if (sortCol === 'observacoes') {
        return (a.observacoes || '').localeCompare(b.observacoes || '', 'pt-BR') * mult;
      }
      if (sortCol === 'ultimaExecucao') {
        return (a.concluidaEm || '').localeCompare(b.concluidaEm || '', 'pt-BR') * mult;
      }
      if (sortCol === 'status') {
        return ((a.concluida ? 1 : 0) - (b.concluida ? 1 : 0)) * mult;
      }
      return 0;
    });
  }, [
    tarefasList,
    catFilter,
    subcatFilter,
    statusFilter,
    nomeFilter,
    freqFilter,
    respFilter,
    prioridadeFilter,
    obsFilter,
    execFilter,
    searchTerm,
    sortCol,
    sortDir,
  ]);

  const filteredCompletedCount = useMemo(
    () => filteredItems.filter((i) => i.concluida).length,
    [filteredItems]
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedItems = useMemo(
    () => tarefasList.filter((i) => selectedSet.has(i.id)),
    [tarefasList, selectedSet]
  );
  const allFilteredSelected =
    filteredItems.length > 0 && filteredItems.every((item) => selectedSet.has(item.id));

  const handleSort = (col: SortColumn) => {
    if (sortCol === col) {
      if (sortDir === 'asc') {
        setSortDir('desc');
      } else {
        setSortCol('default');
        setSortDir('asc');
      }
    } else {
      setSortCol(col);
      setSortDir('asc');
    }
  };

  const renderSortIcon = (col: SortColumn) => {
    if (sortCol !== col) return <ArrowUpDown className="w-3 h-3 text-slate-600" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-cyan-400" />
    ) : (
      <ArrowDown className="w-3 h-3 text-cyan-400" />
    );
  };

  const handleToggleSelectRow = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAllFiltered = () => {
    if (filteredItems.length === 0) return;
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredItems.map((i) => i.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filteredItems.map((i) => i.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleBulkSetStatus = (concluida: boolean) => {
    if (selectedItems.length === 0) return;
    const now = new Date();
    const stamp = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    const updated = tarefasList.map((item) =>
      selectedSet.has(item.id)
        ? { ...item, concluida, concluidaEm: concluida ? stamp : undefined }
        : item
    );
    onSaveTarefas(updated);
    onNotify(
      `${selectedItems.length} tarefa${selectedItems.length === 1 ? ' marcada' : 's marcadas'} como ${
        concluida ? 'concluída(s)' : 'pendente(s)'
      }.`,
      'success'
    );
    setSelectedIds([]);
  };

  const handleBulkDelete = () => {
    if (selectedItems.length === 0) return;
    onRequestConfirm(
      `Remover ${selectedItems.length} tarefa${selectedItems.length === 1 ? ' selecionada' : 's selecionadas'} da planilha?`,
      () => {
        onSaveTarefas(tarefasList.filter((i) => !selectedSet.has(i.id)));
        onNotify(`${selectedItems.length} tarefa(s) removida(s).`, 'info');
        setSelectedIds([]);
      }
    );
  };

  const handleInlineRowAdd = () => {
    const cleanName = newNome.trim();
    if (!cleanName) {
      onNotify('Digite o nome da tarefa para incluir na planilha.', 'error');
      return;
    }

    const nova: TaskItem = {
      id: Date.now(),
      nome: cleanName,
      categoria: newCat || (catFilter !== 'todas' ? catFilter : 'diaria'),
      subcategoria: newSubcat.trim() || undefined,
      frequencia: newFreq.trim() || undefined,
      responsavel: newResp.trim() || undefined,
      prioridade: newPrioridade || 'normal',
      observacoes: newObs.trim() || undefined,
      concluida: false,
    };
    onSaveTarefas([nova, ...tarefasList]);
    setNewNome('');
    setNewCat('');
    setNewSubcat('');
    setNewFreq('');
    setNewResp('');
    setNewPrioridade('');
    setNewObs('');
    onNotify(`"${cleanName}" adicionada à planilha!`, 'success');
  };

  const handleNewRowKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleInlineRowAdd();
    }
  };

  const handleUpdateField = (id: number, patch: Partial<TaskItem>) => {
    const updated = tarefasList.map((item) =>
      item.id === id ? { ...item, ...patch } : item
    );
    onSaveTarefas(updated);
  };

  const buildZeroedListaPadrao = (source: TaskItem[], useFreshIds = false): TaskItem[] => {
    const baseId = useFreshIds ? Date.now() : 20001;
    return source.map((item, idx) => ({
      id: baseId + idx,
      nome: item.nome,
      categoria: item.categoria,
      subcategoria: item.subcategoria,
      frequencia: item.frequencia,
      responsavel: item.responsavel,
      prioridade: item.prioridade || 'normal',
      observacoes: item.observacoes,
      concluida: false,
      concluidaEm: undefined,
    }));
  };

  const normalizeListaPadrao = (list: TaskItem[]): TaskItem[] =>
    list
      .filter((item) => item.nome.trim().length > 0)
      .map((item, idx) => ({
        id: item.id || Date.now() + idx,
        nome: item.nome.trim(),
        categoria: item.categoria,
        subcategoria: item.subcategoria?.trim() || undefined,
        frequencia: item.frequencia?.trim() || undefined,
        responsavel: item.responsavel?.trim() || undefined,
        prioridade: item.prioridade || ('normal' as const),
        observacoes: item.observacoes?.trim() || undefined,
        concluida: false,
      }));

  const commitDraftPadrao = (nextList: TaskItem[]) => {
    const normalized = normalizeListaPadrao(nextList);
    setDraftPadrao(normalized);
    onSaveListaPadrao(normalized);
    setPadraoLastSavedAt(
      new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
  };

  const restoreByCategoryToSheet = (
    targetCategory: 'todas' | TaskCategory,
    sourceList: TaskItem[]
  ) => {
    const catLabel =
      targetCategory === 'todas'
        ? 'Todas as Rotinas'
        : TASK_CATEGORIES.find((c) => c.id === targetCategory)?.label || targetCategory;

    const categoryItems =
      targetCategory === 'todas'
        ? sourceList
        : sourceList.filter((item) => item.categoria === targetCategory);

    if (categoryItems.length === 0) {
      onNotify(
        `Nenhuma tarefa salva na Lista Padrão para ${catLabel}. Clique no lápis para cadastrar.`,
        'info'
      );
      return;
    }

    const applyZeroed = () => {
      if (targetCategory === 'todas') {
        const zeroed = buildZeroedListaPadrao(categoryItems, false);
        onSaveTarefas(zeroed);
        setSelectedIds([]);
        onNotify(
          `Lista Padrão de Tarefas restaurada (${zeroed.length} tarefas pendentes)!`,
          'success'
        );
      } else {
        const preservedOtherCats = tarefasList.filter(
          (item) => item.categoria !== targetCategory
        );
        const zeroedCat = buildZeroedListaPadrao(categoryItems, true);
        onSaveTarefas([...preservedOtherCats, ...zeroedCat]);
        setSelectedIds([]);
        setCatFilter(targetCategory);
        setSubcatFilter('todas');
        onNotify(
          `Lista Padrão de ${catLabel} restaurada (${zeroedCat.length} tarefas pendentes)!`,
          'success'
        );
      }
    };

    const existingInTarget =
      targetCategory === 'todas'
        ? tarefasList.length
        : tarefasList.filter((item) => item.categoria === targetCategory).length;

    if (existingInTarget === 0) {
      applyZeroed();
    } else {
      onRequestConfirm(
        targetCategory === 'todas'
          ? 'Carregar toda a Lista Padrão de Tarefas (todas como Pendente)? As tarefas atuais da planilha serão substituídas.'
          : `Restaurar a Lista Padrão salva de ${catLabel} (${categoryItems.length} tarefas pendentes)? As tarefas atuais de ${catLabel} na planilha serão substituídas.`,
        applyZeroed
      );
    }
  };

  const handleLoadListaPadrao = () => {
    const source = listaPadrao.length > 0 ? listaPadrao : DEFAULT_TAREFAS;
    restoreByCategoryToSheet(catFilter, source);
  };

  const openEditListaPadrao = () => {
    const source = listaPadrao.length > 0 ? listaPadrao : DEFAULT_TAREFAS;
    setDraftPadrao(source.map((item) => ({ ...item })));
    setPadraoCatFilter(catFilter);
    setPadraoNewCat(catFilter === 'todas' ? 'diaria' : catFilter);
    setPadraoNewNome('');
    setPadraoNewSubcat('');
    setPadraoNewObs('');
    setPadraoLastSavedAt('');
    setPadraoModalOpen(true);
  };

  const handleAddPadraoItem = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = padraoNewNome.trim();
    if (!clean) return;
    const nextList: TaskItem[] = [
      {
        id: Date.now(),
        nome: clean,
        categoria: padraoNewCat,
        subcategoria: padraoNewSubcat.trim() || undefined,
        prioridade: 'normal',
        observacoes: padraoNewObs.trim() || undefined,
        concluida: false,
      },
      ...draftPadrao,
    ];
    commitDraftPadrao(nextList);
    setPadraoNewNome('');
    setPadraoNewSubcat('');
    setPadraoNewObs('');
    onNotify(`"${clean}" salva automaticamente na categoria!`, 'success');
  };

  const handleCopyCurrentToPadrao = () => {
    const targetCat = padraoCatFilter;
    const sheetItems =
      targetCat === 'todas'
        ? tarefasList
        : tarefasList.filter((item) => item.categoria === targetCat);

    if (sheetItems.length === 0) {
      onNotify(
        targetCat === 'todas'
          ? 'A planilha atual está vazia.'
          : 'Não há tarefas desta categoria na planilha atual.',
        'error'
      );
      return;
    }

    if (targetCat === 'todas') {
      commitDraftPadrao(buildZeroedListaPadrao(sheetItems, true));
      onNotify('Todas as categorias da planilha copiadas e salvas na Lista Padrão!', 'success');
    } else {
      const preservedOther = draftPadrao.filter((item) => item.categoria !== targetCat);
      const copiedCat = buildZeroedListaPadrao(sheetItems, true);
      commitDraftPadrao([...preservedOther, ...copiedCat]);
      const catLabel =
        TASK_CATEGORIES.find((c) => c.id === targetCat)?.label || targetCat;
      onNotify(
        `Categoria ${catLabel} (${copiedCat.length} tarefas) salva automaticamente!`,
        'success'
      );
    }
  };

  const handleRestoreDefaultsPadrao = () => {
    if (padraoCatFilter === 'todas') {
      const defaultsZeroed = DEFAULT_TAREFAS.map((item) => ({ ...item }));
      commitDraftPadrao(defaultsZeroed);
      onNotify(`${defaultsZeroed.length} rotinas originais restauradas e salvas!`, 'success');
    } else {
      const preservedOther = draftPadrao.filter((item) => item.categoria !== padraoCatFilter);
      const defaultsCat = DEFAULT_TAREFAS.filter(
        (item) => item.categoria === padraoCatFilter
      ).map((item) => ({ ...item }));
      commitDraftPadrao([...defaultsCat, ...preservedOther]);
      const catLabel =
        TASK_CATEGORIES.find((c) => c.id === padraoCatFilter)?.label || padraoCatFilter;
      onNotify(
        `Rotinas originais de ${catLabel} (${defaultsCat.length} tarefas) restauradas e salvas!`,
        'success'
      );
    }
  };

  const closePadraoModal = () => {
    commitDraftPadrao(draftPadrao);
    setPadraoModalOpen(false);
  };

  const padraoCategoryCounts = useMemo(() => {
    const counts: Record<TaskCategory, number> = {
      diaria: 0,
      semanal_quinzenal: 0,
      mensal_sazonal: 0,
    };
    for (const item of draftPadrao) {
      if (counts[item.categoria] !== undefined) {
        counts[item.categoria] += 1;
      }
    }
    return counts;
  }, [draftPadrao]);

  const filteredDraftPadrao = useMemo(() => {
    if (padraoCatFilter === 'todas') return draftPadrao;
    return draftPadrao.filter((item) => item.categoria === padraoCatFilter);
  }, [draftPadrao, padraoCatFilter]);

  const handleResetCompleted = () => {
    if (filteredCompletedCount === 0) return;
    const targetIds = new Set(filteredItems.filter((i) => i.concluida).map((i) => i.id));
    onRequestConfirm(
      `Reiniciar ${targetIds.size} tarefa${targetIds.size === 1 ? ' concluída' : 's concluídas'} para Pendente (novo ciclo)?`,
      () => {
        const updated = tarefasList.map((item) =>
          targetIds.has(item.id)
            ? { ...item, concluida: false, concluidaEm: undefined }
            : item
        );
        onSaveTarefas(updated);
        onNotify(`${targetIds.size} tarefa(s) reiniciada(s) para o novo ciclo!`, 'success');
      }
    );
  };

  const handleExportCsv = () => {
    if (filteredItems.length === 0) {
      onNotify('Nenhuma tarefa para exportar.', 'error');
      return;
    }
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const header = [
      '#',
      'Status',
      'Tarefa',
      'Rotina',
      'Comodo / Area',
      'Frequencia',
      'Responsavel',
      'Prioridade',
      'Detalhes / Observacoes',
      'Ultima Execucao',
    ].join(';');

    const rows = filteredItems.map((item, idx) => {
      const catLabel =
        TASK_CATEGORIES.find((c) => c.id === item.categoria)?.label || item.categoria;
      return [
        String(idx + 1),
        item.concluida ? 'Concluida' : 'Pendente',
        escapeCsv(item.nome),
        escapeCsv(catLabel),
        escapeCsv(item.subcategoria || ''),
        escapeCsv(item.frequencia || ''),
        escapeCsv(item.responsavel || ''),
        item.prioridade === 'urgente' ? 'Urgente' : 'Normal',
        escapeCsv(item.observacoes || ''),
        escapeCsv(item.concluidaEm || ''),
      ].join(';');
    });

    const csvContent = `\uFEFF${[header, ...rows].join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tarefas-casa-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Planilha de tarefas exportada para abrir no Excel!', 'success');
  };

  const openAddModal = () => {
    const defaultCat = catFilter === 'todas' ? 'diaria' : catFilter;
    const defaultSub =
      subcatFilter !== 'todas'
        ? subcatFilter
        : SUBCATEGORIAS_TAREFAS[defaultCat][0] || '';
    setEditingId(null);
    setNome('');
    setCategoria(defaultCat);
    setSubcategoria(defaultSub);
    setFrequencia(
      defaultCat === 'diaria'
        ? 'Diária'
        : defaultCat === 'semanal_quinzenal'
          ? 'Semanal'
          : 'Mensal'
    );
    setResponsavel('');
    setPrioridade('normal');
    setObservacoes('');
    setModalOpen(true);
  };

  const openEditModal = (item: TaskItem) => {
    setEditingId(item.id);
    setNome(item.nome);
    setCategoria(item.categoria);
    setSubcategoria(item.subcategoria || '');
    setFrequencia(item.frequencia || '');
    setResponsavel(item.responsavel || '');
    setPrioridade(item.prioridade || 'normal');
    setObservacoes(item.observacoes || '');
    setModalOpen(true);
  };

  const handleDelete = (item: TaskItem) => {
    onRequestConfirm(`Remover "${item.nome}" da lista de tarefas?`, () => {
      onSaveTarefas(tarefasList.filter((i) => i.id !== item.id));
      setSelectedIds((prev) => prev.filter((id) => id !== item.id));
      onNotify(`Tarefa "${item.nome}" removida.`, 'info');
    });
  };

  const handleModalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nome.trim();
    if (!cleanName) return;

    if (editingId !== null) {
      const updated = tarefasList.map((item) =>
        item.id === editingId
          ? {
              ...item,
              nome: cleanName,
              categoria,
              subcategoria: subcategoria.trim() || undefined,
              frequencia: frequencia.trim() || undefined,
              responsavel: responsavel.trim() || undefined,
              prioridade,
              observacoes: observacoes.trim() || undefined,
            }
          : item
      );
      onSaveTarefas(updated);
      onNotify('Tarefa atualizada e sincronizada!', 'success');
    } else {
      const nova: TaskItem = {
        id: Date.now(),
        nome: cleanName,
        categoria,
        subcategoria: subcategoria.trim() || undefined,
        frequencia: frequencia.trim() || undefined,
        responsavel: responsavel.trim() || undefined,
        prioridade,
        observacoes: observacoes.trim() || undefined,
        concluida: false,
      };
      onSaveTarefas([nova, ...tarefasList]);
      onNotify(`"${cleanName}" adicionada à planilha!`, 'success');
    }
    setModalOpen(false);
  };

  return (
    <section className="space-y-5">
      {/* Datalists */}
      {TASK_CATEGORIES.map((cat) => (
        <datalist key={cat.id} id={`task-subcats-${cat.id}`}>
          {SUBCATEGORIAS_TAREFAS[cat.id].map((sub) => (
            <option key={sub} value={sub} />
          ))}
        </datalist>
      ))}
      <datalist id="task-frequencias">
        {FREQUENCIAS_SUGERIDAS.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
      <datalist id="task-responsaveis">
        {adminsList.map((adm) => (
          <option key={adm.id} value={adm.nome} />
        ))}
      </datalist>

      <header className="bg-slate-900/60 border border-slate-800/60 p-4 sm:p-6 rounded-2xl backdrop-blur-md shadow-xl flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
        <div className="min-w-0">
          <span className="text-[11px] sm:text-xs uppercase tracking-widest text-cyan-400 font-bold">
            Rotinas da Casa · Modo Planilha Excel
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">Tarefas</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-stretch rounded-xl border border-slate-700 bg-slate-800 overflow-hidden max-w-full">
            <button
              type="button"
              onClick={handleLoadListaPadrao}
              className="hover:bg-slate-700 text-slate-200 text-xs font-semibold px-3 sm:px-3.5 py-2.5 transition flex items-center gap-2 cursor-pointer truncate"
              title="Restaurar Lista Padrão salva da categoria ativa (todas pendentes)"
            >
              <ListPlus className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="truncate">
                {catFilter === 'todas'
                  ? 'Lista Padrão'
                  : `Lista Padrão · ${
                      TASK_CATEGORIES.find((c) => c.id === catFilter)?.label || catFilter
                    }`}
              </span>
            </button>
            <button
              type="button"
              onClick={openEditListaPadrao}
              aria-label="Editar Lista Padrão de Tarefas"
              title="Editar rotinas da Lista Padrão por categoria"
              className="border-l border-slate-700 px-2.5 hover:bg-slate-700 text-slate-400 hover:text-amber-300 transition flex items-center justify-center cursor-pointer shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>
          {filteredItems.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold px-3 sm:px-3.5 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Exportar Excel</span>
            </button>
          )}
          {filteredCompletedCount > 0 && (
            <button
              type="button"
              onClick={handleResetCompleted}
              className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold px-3 sm:px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Reiniciar tarefas concluídas visíveis para Pendente (novo ciclo)"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Reiniciar ({filteredCompletedCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={openAddModal}
            className="bg-cyan-600 hover:bg-cyan-500 text-white text-xs sm:text-sm font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl transition shadow-lg shadow-cyan-600/20 flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Adicionar Tarefa</span>
          </button>
        </div>
      </header>

      {/* RESUMO */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 sm:p-4">
          <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Total de Tarefas
          </span>
          <p className="text-xl sm:text-2xl font-extrabold text-white mt-1 font-mono tabular-nums">
            {summary.total}
          </p>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 sm:p-4">
          <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
            Pendentes
          </span>
          <p className="text-xl sm:text-2xl font-extrabold text-white mt-1 font-mono tabular-nums">
            {summary.pendentes}
          </p>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 sm:p-4">
          <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
            Concluídas
          </span>
          <p className="text-xl sm:text-2xl font-extrabold text-white mt-1 font-mono tabular-nums">
            {summary.concluidas}
          </p>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 sm:p-4">
          <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-cyan-400 font-semibold">
            Progresso Geral
          </span>
          <p className="text-xl sm:text-2xl font-extrabold text-white mt-1 font-mono tabular-nums">
            {summary.progress}%
          </p>
        </div>
      </div>

      {/* FILTROS POR ROTINA, CÔMODO E BUSCA */}
      <div className="space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCatFilter('todas');
                setSubcatFilter('todas');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                catFilter === 'todas'
                  ? 'bg-cyan-600 border-cyan-500 text-white'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              Todas
            </button>
            {TASK_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCatFilter(c.id);
                  setSubcatFilter('todas');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                  catFilter === c.id
                    ? 'bg-cyan-600 border-cyan-500 text-white'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-slate-900/80 border border-slate-800 rounded-xl p-1">
              {(['todas', 'pendentes', 'concluidas'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {st === 'todas' ? 'Todas' : st === 'pendentes' ? 'Pendentes' : 'Concluídas'}
                </button>
              ))}
            </div>

            <div className="flex bg-slate-900/80 border border-slate-800 rounded-xl p-1" role="group" aria-label="Modo de visualização">
              <button
                type="button"
                onClick={() => {
                  setViewMode('cards');
                  setManualViewSet(true);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition flex items-center gap-1.5 whitespace-nowrap ${
                  viewMode === 'cards'
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('table');
                  setManualViewSet(true);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition flex items-center gap-1.5 whitespace-nowrap ${
                  viewMode === 'table'
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Planilha</span>
              </button>
            </div>

            {viewMode === 'cards' && (
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  mobileFiltersOpen
                    ? 'bg-cyan-600/20 border-cyan-500/50 text-cyan-300'
                    : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filtros &amp; Ordem</span>
              </button>
            )}

            <div className="relative flex-1 sm:flex-initial min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filtrar tarefas..."
                className="bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500 w-full sm:w-52"
              />
            </div>

            {hasAnyActiveFilter && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-semibold px-2.5 py-1.5 rounded-xl transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Limpar todos os filtros ativos"
              >
                <X className="w-3.5 h-3.5" />
                <span>Limpar filtros</span>
              </button>
            )}
          </div>
        </div>

      </div>

      {/* BARRA DE AÇÕES PARA LINHAS SELECIONADAS */}
      {selectedItems.length > 0 && (
        <div className="bg-cyan-950/35 border border-cyan-500/40 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs font-semibold text-cyan-200 font-mono tabular-nums">
            <span>
              {selectedItems.length}{' '}
              {selectedItems.length === 1 ? 'tarefa selecionada' : 'tarefas selecionadas'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulkSetStatus(true)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer transition whitespace-nowrap"
            >
              Marcar Concluídas
            </button>
            <button
              type="button"
              onClick={() => handleBulkSetStatus(false)}
              className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer transition whitespace-nowrap"
            >
              Marcar Pendentes
            </button>
            <button
              type="button"
              onClick={handleBulkDelete}
              className="bg-rose-600/85 hover:bg-rose-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer transition whitespace-nowrap"
            >
              Excluir Selecionadas
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-slate-400 hover:text-white text-xs font-semibold px-2 py-1.5 cursor-pointer transition whitespace-nowrap"
            >
              Limpar Seleção
            </button>
          </div>
        </div>
      )}

      {viewMode === 'cards' ? (
        <div className="space-y-3">
          {/* Painel de Filtros por Coluna & Ordenação no modo Cards */}
          {mobileFiltersOpen && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                  Filtros por Coluna &amp; Ordenação
                </span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Fechar filtros"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Ordenar por</label>
                  <div className="flex gap-1.5">
                    <select
                      value={sortCol}
                      onChange={(e) => setSortCol(e.target.value as SortColumn)}
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                    >
                      <option value="default">Padrão</option>
                      <option value="nome">Tarefa</option>
                      <option value="categoria">Rotina</option>
                      <option value="subcategoria">Cômodo / Área</option>
                      <option value="frequencia">Frequência</option>
                      <option value="responsavel">Responsável</option>
                      <option value="prioridade">Prioridade</option>
                      <option value="ultimaExecucao">Última Execução</option>
                      <option value="status">Status</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                      className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 cursor-pointer"
                      title="Inverter ordem"
                    >
                      {sortDir === 'asc' ? '↑' : '↓'}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Tarefa</label>
                  <select
                    value={nomeFilter}
                    onChange={(e) => setNomeFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="todas">Todas</option>
                    {columnFilterOptions.nomeOpts.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Cômodo / Área</label>
                  <select
                    value={subcatFilter}
                    onChange={(e) => setSubcatFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="todas">Todos</option>
                    {availableSubcategories.map((sub) => (
                      <option key={sub} value={sub}>{sub}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Frequência</label>
                  <select
                    value={freqFilter}
                    onChange={(e) => setFreqFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="todas">Todas</option>
                    {columnFilterOptions.freqOpts.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Responsável</label>
                  <select
                    value={respFilter}
                    onChange={(e) => setRespFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="todas">Todos</option>
                    {columnFilterOptions.respOpts.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Prioridade</label>
                  <select
                    value={prioridadeFilter}
                    onChange={(e) => setPrioridadeFilter(e.target.value as 'todas' | 'normal' | 'urgente')}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="todas">Todas</option>
                    <option value="normal">Normal</option>
                    <option value="urgente">Urgente</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Detalhes / Obs.</label>
                  <select
                    value={obsFilter}
                    onChange={(e) => setObsFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="todas">Todos</option>
                    {columnFilterOptions.obsOpts.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Última Execução</label>
                  <select
                    value={execFilter}
                    onChange={(e) => setExecFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="todas">Todas</option>
                    {columnFilterOptions.execOpts.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Inclusão Rápida no modo Cards */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={newNome}
                onChange={(e) => setNewNome(e.target.value)}
                onKeyDown={handleNewRowKeyDown}
                placeholder="Nova tarefa (Enter para incluir)..."
                className="sm:col-span-5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
              />
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as TaskCategory | '')}
                aria-label="Rotina da nova tarefa"
                className="sm:col-span-3 bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                <option value="">Rotina...</option>
                {TASK_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
              <input
                type="text"
                list={`task-subcats-${newCat || 'diaria'}`}
                value={newSubcat}
                onChange={(e) => setNewSubcat(e.target.value)}
                onKeyDown={handleNewRowKeyDown}
                placeholder="Cômodo / Área..."
                className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-cyan-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
              />
              <button
                type="button"
                onClick={handleInlineRowAdd}
                className="sm:col-span-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold px-3 py-2 rounded-xl cursor-pointer"
              >
                Incluir
              </button>
            </div>
          </div>

          {/* Barra selecionar todos */}
          {filteredItems.length > 0 && (
            <div className="flex items-center justify-between px-1 text-xs text-slate-400">
              <button
                type="button"
                onClick={handleToggleSelectAllFiltered}
                className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center font-mono text-[10px] ${
                    allFilteredSelected
                      ? 'bg-cyan-600 border-cyan-500 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {allFilteredSelected ? <Check className="w-3 h-3" /> : '#'}
                </span>
                <span>{allFilteredSelected ? 'Desmarcar visíveis' : 'Selecionar visíveis'}</span>
              </button>
              <span className="font-mono tabular-nums">
                {filteredItems.length} {filteredItems.length === 1 ? 'tarefa' : 'tarefas'}
              </span>
            </div>
          )}

          {filteredItems.length === 0 ? (
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl py-10 px-6 text-center">
              <ClipboardCheck className="w-9 h-9 text-cyan-400/70 mx-auto mb-2" />
              <p className="text-sm font-semibold text-white">
                Nenhuma tarefa encontrada nesta visualização.
              </p>
              <p className="text-xs text-slate-400 mt-1 mb-4">
                Use a barra rápida acima ou restaure a Lista Padrão.
              </p>
              <button
                type="button"
                onClick={openAddModal}
                className="bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar Tarefa</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredItems.map((item, idx) => (
                <MobileTarefaCard
                  key={item.id}
                  index={idx}
                  item={item}
                  isSelected={selectedSet.has(item.id)}
                  onToggleSelect={handleToggleSelectRow}
                  onToggleTarefa={onToggleTarefa}
                  onEditModal={openEditModal}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}

          {filteredItems.length > 0 && (
            <div className="bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
              <span className="text-slate-300 font-semibold">
                Σ {filteredItems.length} {filteredItems.length === 1 ? 'tarefa' : 'tarefas'}
              </span>
              <span className="text-emerald-300 font-bold">
                {filteredCompletedCount} concluída(s)
              </span>
            </div>
          )}
        </div>
      ) : (
      /* PLANILHA ESTILO EXCEL */
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-slate-950 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400 select-none">
                <th className="w-11 p-0 text-center font-mono border-r border-slate-800">
                  <button
                    type="button"
                    onClick={handleToggleSelectAllFiltered}
                    aria-label={
                      allFilteredSelected
                        ? 'Desmarcar todas as linhas visíveis'
                        : 'Selecionar todas as linhas visíveis'
                    }
                    title={
                      allFilteredSelected
                        ? 'Desmarcar todas as linhas visíveis'
                        : 'Clique para selecionar todas as linhas visíveis'
                    }
                    className={`w-full h-9 flex items-center justify-center cursor-pointer transition ${
                      allFilteredSelected
                        ? 'bg-cyan-600 text-white font-bold'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {allFilteredSelected ? <Check className="w-3.5 h-3.5" /> : '#'}
                  </button>
                </th>
                <th className="w-34 px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Status"
                    value={statusFilter}
                    defaultValue="todas"
                    options={[
                      { value: 'pendentes', label: 'Pendente' },
                      { value: 'concluidas', label: 'Concluída' },
                    ]}
                    onChange={(val) =>
                      setStatusFilter(val as 'todas' | 'pendentes' | 'concluidas')
                    }
                    onSort={() => handleSort('status')}
                    sortIcon={renderSortIcon('status')}
                    accent="cyan"
                  />
                </th>
                <th className="min-w-[230px] px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Tarefa"
                    value={nomeFilter}
                    defaultValue="todas"
                    options={columnFilterOptions.nomeOpts}
                    onChange={setNomeFilter}
                    onSort={() => handleSort('nome')}
                    sortIcon={renderSortIcon('nome')}
                    accent="cyan"
                  />
                </th>
                <th className="w-40 px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Rotina"
                    value={catFilter}
                    defaultValue="todas"
                    options={TASK_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))}
                    onChange={(val) => {
                      setCatFilter(val as 'todas' | TaskCategory);
                      setSubcatFilter('todas');
                    }}
                    onSort={() => handleSort('categoria')}
                    sortIcon={renderSortIcon('categoria')}
                    accent="cyan"
                  />
                </th>
                <th className="w-52 px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Cômodo / Área"
                    value={subcatFilter}
                    defaultValue="todas"
                    options={availableSubcategories.map((sub) => ({ value: sub, label: sub }))}
                    onChange={setSubcatFilter}
                    onSort={() => handleSort('subcategoria')}
                    sortIcon={renderSortIcon('subcategoria')}
                    accent="cyan"
                  />
                </th>
                <th className="w-36 px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Frequência"
                    value={freqFilter}
                    defaultValue="todas"
                    options={columnFilterOptions.freqOpts}
                    onChange={setFreqFilter}
                    onSort={() => handleSort('frequencia')}
                    sortIcon={renderSortIcon('frequencia')}
                    accent="cyan"
                  />
                </th>
                <th className="w-36 px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Responsável"
                    value={respFilter}
                    defaultValue="todas"
                    options={columnFilterOptions.respOpts}
                    onChange={setRespFilter}
                    onSort={() => handleSort('responsavel')}
                    sortIcon={renderSortIcon('responsavel')}
                    accent="cyan"
                  />
                </th>
                <th className="w-32 px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Prioridade"
                    value={prioridadeFilter}
                    defaultValue="todas"
                    options={[
                      { value: 'normal', label: 'Normal' },
                      { value: 'urgente', label: 'Urgente' },
                    ]}
                    onChange={(val) =>
                      setPrioridadeFilter(val as 'todas' | 'normal' | 'urgente')
                    }
                    onSort={() => handleSort('prioridade')}
                    sortIcon={renderSortIcon('prioridade')}
                    accent="cyan"
                  />
                </th>
                <th className="min-w-[200px] px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Detalhes / Obs."
                    value={obsFilter}
                    defaultValue="todas"
                    options={columnFilterOptions.obsOpts}
                    onChange={setObsFilter}
                    onSort={() => handleSort('observacoes')}
                    sortIcon={renderSortIcon('observacoes')}
                    accent="cyan"
                  />
                </th>
                <th className="w-40 px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Última Execução"
                    value={execFilter}
                    defaultValue="todas"
                    options={columnFilterOptions.execOpts}
                    onChange={setExecFilter}
                    onSort={() => handleSort('ultimaExecucao')}
                    sortIcon={renderSortIcon('ultimaExecucao')}
                    accent="cyan"
                  />
                </th>
                <th className="w-18 px-2 py-2.5 text-center font-semibold whitespace-nowrap">
                  Ações
                </th>
              </tr>

              {/* LINHA DE ENTRADA RÁPIDA ESTILO EXCEL (EM BRANCO) */}
              <tr className="bg-slate-950/70 border-b-2 border-slate-700/80">
                <td className="px-2 py-1 text-center font-mono text-xs text-cyan-400 font-bold border-r border-slate-800">
                  +
                </td>
                <td className="px-3 py-1 text-[11px] font-semibold text-slate-500 border-r border-slate-800 whitespace-nowrap">
                  Nova tarefa
                </td>
                <td className="p-0 border-r border-slate-800">
                  <input
                    type="text"
                    value={newNome}
                    onChange={(e) => setNewNome(e.target.value)}
                    onKeyDown={handleNewRowKeyDown}
                    placeholder="Digite a tarefa e aperte Enter..."
                    className="w-full h-9 px-3 bg-transparent text-xs text-white placeholder:text-slate-500 focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500"
                  />
                </td>
                <td className="p-0 border-r border-slate-800">
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value as TaskCategory | '')}
                    onKeyDown={handleNewRowKeyDown}
                    aria-label="Rotina da nova tarefa"
                    className="w-full h-9 px-2 bg-transparent text-xs text-slate-200 focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500 cursor-pointer"
                  >
                    <option value="" className="bg-slate-950 text-slate-500" />
                    {TASK_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id} className="bg-slate-950 text-white">
                        {c.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-0 border-r border-slate-800">
                  <input
                    type="text"
                    list={`task-subcats-${newCat || 'diaria'}`}
                    value={newSubcat}
                    onChange={(e) => setNewSubcat(e.target.value)}
                    onKeyDown={handleNewRowKeyDown}
                    aria-label="Cômodo da nova tarefa"
                    className="w-full h-9 px-2.5 bg-transparent text-xs text-cyan-200/90 focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500"
                  />
                </td>
                <td className="p-0 border-r border-slate-800">
                  <input
                    type="text"
                    list="task-frequencias"
                    value={newFreq}
                    onChange={(e) => setNewFreq(e.target.value)}
                    onKeyDown={handleNewRowKeyDown}
                    aria-label="Frequência da nova tarefa"
                    className="w-full h-9 px-2.5 bg-transparent text-xs text-slate-200 focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500"
                  />
                </td>
                <td className="p-0 border-r border-slate-800">
                  <input
                    type="text"
                    list="task-responsaveis"
                    value={newResp}
                    onChange={(e) => setNewResp(e.target.value)}
                    onKeyDown={handleNewRowKeyDown}
                    aria-label="Responsável da nova tarefa"
                    className="w-full h-9 px-2.5 bg-transparent text-xs text-slate-200 focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500"
                  />
                </td>
                <td className="p-0 border-r border-slate-800">
                  <select
                    value={newPrioridade}
                    onChange={(e) =>
                      setNewPrioridade(e.target.value as 'normal' | 'urgente' | '')
                    }
                    onKeyDown={handleNewRowKeyDown}
                    aria-label="Prioridade da nova tarefa"
                    className="w-full h-9 px-2 bg-transparent text-xs text-slate-200 focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500 cursor-pointer"
                  >
                    <option value="" className="bg-slate-950 text-slate-500" />
                    <option value="normal" className="bg-slate-950 text-slate-200">
                      Normal
                    </option>
                    <option value="urgente" className="bg-slate-950 text-rose-400">
                      Urgente
                    </option>
                  </select>
                </td>
                <td className="p-0 border-r border-slate-800">
                  <input
                    type="text"
                    value={newObs}
                    onChange={(e) => setNewObs(e.target.value)}
                    onKeyDown={handleNewRowKeyDown}
                    aria-label="Detalhes da nova tarefa"
                    className="w-full h-9 px-3 bg-transparent text-xs text-slate-300 focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500"
                  />
                </td>
                <td className="px-2.5 py-1 text-[11px] text-slate-600 border-r border-slate-800 select-none">
                  —
                </td>
                <td className="px-2 py-1 text-center">
                  <button
                    type="button"
                    onClick={handleInlineRowAdd}
                    className="w-full bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold px-2 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap"
                    title="Incluir linha na planilha"
                  >
                    Incluir
                  </button>
                </td>
              </tr>
            </thead>

            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 px-6 text-center">
                    <ClipboardCheck className="w-9 h-9 text-cyan-400/70 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-white">
                      Nenhuma tarefa encontrada nesta visualização.
                    </p>
                    <p className="text-xs text-slate-400 mt-1 mb-4">
                      Digite diretamente na linha superior da tabela ou restaure a Lista Padrão.
                    </p>
                    <button
                      type="button"
                      onClick={openAddModal}
                      className="bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar Tarefa</span>
                    </button>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item, idx) => (
                  <SpreadsheetRow
                    key={item.id}
                    index={idx}
                    item={item}
                    isSelected={selectedSet.has(item.id)}
                    onToggleSelect={handleToggleSelectRow}
                    onToggleTarefa={onToggleTarefa}
                    onUpdateField={handleUpdateField}
                    onEditModal={openEditModal}
                    onDelete={handleDelete}
                  />
                ))
              )}
            </tbody>

            {filteredItems.length > 0 && (
              <tfoot>
                <tr className="bg-slate-950 border-t-2 border-slate-700 text-xs font-bold">
                  <td className="px-2 py-2.5 text-center font-mono text-slate-500 border-r border-slate-800">
                    Σ
                  </td>
                  <td
                    colSpan={4}
                    className="px-3 py-2.5 text-slate-300 border-r border-slate-800 font-mono tabular-nums"
                  >
                    {filteredItems.length} {filteredItems.length === 1 ? 'tarefa' : 'tarefas'} ·{' '}
                    {filteredCompletedCount} concluída(s)
                  </td>
                  <td colSpan={6} className="px-3 py-2.5 text-slate-500 font-normal">
                    Clique em # para selecionar linhas, em Pendente/Concluída para marcar ou em qualquer célula para editar.
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
      )}

      {/* MODAL ADICIONAR / EDITAR TAREFA */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5 my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-cyan-400" />
                <span>{editingId !== null ? 'Editar Tarefa' : 'Nova Tarefa'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Nome da Tarefa
                </label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Limpar filtros de ar-condicionado..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Rotina
                  </label>
                  <select
                    value={categoria}
                    onChange={(e) => {
                      const nextCat = e.target.value as TaskCategory;
                      setCategoria(nextCat);
                      if (!subcategoria.trim()) {
                        setSubcategoria(SUBCATEGORIAS_TAREFAS[nextCat][0] || '');
                      }
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-cyan-500"
                  >
                    {TASK_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Cômodo / Área
                  </label>
                  <input
                    type="text"
                    list={`task-subcats-${categoria}`}
                    value={subcategoria}
                    onChange={(e) => setSubcategoria(e.target.value)}
                    placeholder="Ex: Cozinha, Porão..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Frequência
                  </label>
                  <input
                    type="text"
                    list="task-frequencias"
                    value={frequencia}
                    onChange={(e) => setFrequencia(e.target.value)}
                    placeholder="Diária, Semanal..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Responsável
                  </label>
                  <input
                    type="text"
                    list="task-responsaveis"
                    value={responsavel}
                    onChange={(e) => setResponsavel(e.target.value)}
                    placeholder="Nome (Opcional)"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Prioridade
                  </label>
                  <select
                    value={prioridade}
                    onChange={(e) => setPrioridade(e.target.value as 'normal' | 'urgente')}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-cyan-500"
                  >
                    <option value="normal">Normal</option>
                    <option value="urgente">Urgente</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Detalhes (Opcional)
                  </label>
                  <input
                    type="text"
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    placeholder="Instruções rápidas..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-cyan-500"
                  />
                </div>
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
                  className="bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs px-5 py-2.5 rounded-xl cursor-pointer"
                >
                  Salvar Tarefa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDITAR LISTA PADRÃO DE TAREFAS (POR CATEGORIA + AUTO-SAVE) */}
      {padraoModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-4xl max-h-[92dvh] rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col gap-3 sm:gap-4 my-auto">
            <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <ListPlus className="w-5 h-5 text-cyan-400" />
                  <span>
                    Editar Lista Padrão de Tarefas ({filteredDraftPadrao.length}
                    {padraoCatFilter !== 'todas'
                      ? ` de ${draftPadrao.length} tarefas`
                      : ' tarefas'}
                    )
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Alterações são salvas automaticamente por categoria de rotina.
                  {padraoLastSavedAt ? ` Último salvamento: ${padraoLastSavedAt}.` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={closePadraoModal}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filtro por Categoria dentro do Modal */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPadraoCatFilter('todas')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                  padraoCatFilter === 'todas'
                    ? 'bg-cyan-600 border-cyan-500 text-white'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Todas ({draftPadrao.length})
              </button>
              {TASK_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setPadraoCatFilter(c.id);
                    setPadraoNewCat(c.id);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                    padraoCatFilter === c.id
                      ? 'bg-cyan-600 border-cyan-500 text-white'
                      : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {c.label} ({padraoCategoryCounts[c.id]})
                </button>
              ))}
            </div>

            {/* Adicionar tarefa na Lista Padrão */}
            <form
              onSubmit={handleAddPadraoItem}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-slate-950/70 border border-slate-800 rounded-xl p-3"
            >
              <input
                type="text"
                value={padraoNewNome}
                onChange={(e) => setPadraoNewNome(e.target.value)}
                placeholder="Nova tarefa padrão..."
                className="sm:col-span-4 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
              />
              <select
                value={padraoNewCat}
                onChange={(e) => {
                  const chosen = e.target.value as TaskCategory;
                  setPadraoNewCat(chosen);
                  if (padraoCatFilter !== 'todas') {
                    setPadraoCatFilter(chosen);
                  }
                }}
                className="sm:col-span-2 bg-slate-900 border border-slate-800 rounded-lg px-2 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                {TASK_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                list={`task-subcats-${padraoNewCat}`}
                value={padraoNewSubcat}
                onChange={(e) => setPadraoNewSubcat(e.target.value)}
                placeholder="Cômodo / Área"
                className="sm:col-span-3 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-cyan-200 focus:outline-none focus:border-cyan-500"
              />
              <input
                type="text"
                value={padraoNewObs}
                onChange={(e) => setPadraoNewObs(e.target.value)}
                placeholder="Detalhes"
                className="sm:col-span-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-cyan-500"
              />
              <button
                type="submit"
                className="sm:col-span-1 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold px-3 py-2 rounded-lg cursor-pointer whitespace-nowrap"
              >
                + Add
              </button>
            </form>

            {/* Lista editável */}
            <div className="flex-1 overflow-auto min-h-[200px] border border-slate-800 rounded-xl bg-slate-950/40">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-950 border-b border-slate-800 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="px-2 py-2 w-10 text-center">#</th>
                    <th className="px-3 py-2">Tarefa</th>
                    <th className="px-2 py-2 w-40">Rotina</th>
                    <th className="px-2 py-2 w-44">Cômodo / Área</th>
                    <th className="px-2 py-2 w-44">Detalhes</th>
                    <th className="px-2 py-2 w-12 text-center">Rem.</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDraftPadrao.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 px-4 text-center text-slate-400">
                        Nenhuma tarefa salva nesta categoria. Adicione acima ou copie da planilha atual.
                      </td>
                    </tr>
                  ) : (
                    filteredDraftPadrao.map((pItem, idx) => (
                      <tr key={pItem.id} className="border-b border-slate-800/80">
                        <td className="px-2 py-1 text-center font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="p-0 border-l border-slate-800/70">
                          <input
                            type="text"
                            value={pItem.nome}
                            onChange={(e) =>
                              setDraftPadrao((prev) =>
                                prev.map((row) =>
                                  row.id === pItem.id
                                    ? { ...row, nome: e.target.value }
                                    : row
                                )
                              )
                            }
                            onBlur={() => commitDraftPadrao(draftPadrao)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            className="w-full h-8 px-2.5 bg-transparent text-white focus:bg-slate-900 focus:outline-none"
                          />
                        </td>
                        <td className="p-0 border-l border-slate-800/70">
                          <select
                            value={pItem.categoria}
                            onChange={(e) => {
                              const nextCat = e.target.value as TaskCategory;
                              const nextList = draftPadrao.map((row) =>
                                row.id === pItem.id ? { ...row, categoria: nextCat } : row
                              );
                              commitDraftPadrao(nextList);
                            }}
                            className="w-full h-8 px-2 bg-transparent text-slate-200 focus:bg-slate-900 focus:outline-none cursor-pointer"
                          >
                            {TASK_CATEGORIES.map((c) => (
                              <option key={c.id} value={c.id} className="bg-slate-950">
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-0 border-l border-slate-800/70">
                          <input
                            type="text"
                            list={`task-subcats-${pItem.categoria}`}
                            value={pItem.subcategoria || ''}
                            onChange={(e) =>
                              setDraftPadrao((prev) =>
                                prev.map((row) =>
                                  row.id === pItem.id
                                    ? { ...row, subcategoria: e.target.value || undefined }
                                    : row
                                )
                              )
                            }
                            onBlur={() => commitDraftPadrao(draftPadrao)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            className="w-full h-8 px-2.5 bg-transparent text-cyan-200/90 focus:bg-slate-900 focus:outline-none"
                          />
                        </td>
                        <td className="p-0 border-l border-slate-800/70">
                          <input
                            type="text"
                            value={pItem.observacoes || ''}
                            onChange={(e) =>
                              setDraftPadrao((prev) =>
                                prev.map((row) =>
                                  row.id === pItem.id
                                    ? { ...row, observacoes: e.target.value || undefined }
                                    : row
                                )
                              )
                            }
                            onBlur={() => commitDraftPadrao(draftPadrao)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            className="w-full h-8 px-2.5 bg-transparent text-slate-300 focus:bg-slate-900 focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-1 text-center border-l border-slate-800/70">
                          <button
                            type="button"
                            onClick={() => {
                              const nextList = draftPadrao.filter(
                                (row) => row.id !== pItem.id
                              );
                              commitDraftPadrao(nextList);
                            }}
                            className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                            title="Remover da Lista Padrão"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyCurrentToPadrao}
                  className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold px-3 py-2 rounded-xl cursor-pointer whitespace-nowrap"
                >
                  {padraoCatFilter === 'todas'
                    ? 'Copiar Tudo da Planilha'
                    : `Copiar ${
                        TASK_CATEGORIES.find((c) => c.id === padraoCatFilter)?.label ||
                        padraoCatFilter
                      } da Planilha`}
                </button>
                <button
                  type="button"
                  onClick={handleRestoreDefaultsPadrao}
                  className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold px-3 py-2 rounded-xl cursor-pointer whitespace-nowrap"
                >
                  {padraoCatFilter === 'todas'
                    ? 'Restaurar 47 Rotinas Originais'
                    : `Restaurar Originais (${
                        TASK_CATEGORIES.find((c) => c.id === padraoCatFilter)?.label
                      })`}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const normalized = normalizeListaPadrao(draftPadrao);
                    commitDraftPadrao(normalized);
                    setPadraoModalOpen(false);
                    restoreByCategoryToSheet(padraoCatFilter, normalized);
                  }}
                  className="bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 font-semibold text-xs px-4 py-2 rounded-xl cursor-pointer whitespace-nowrap"
                >
                  {padraoCatFilter === 'todas'
                    ? 'Restaurar Tudo na Planilha'
                    : `Restaurar ${
                        TASK_CATEGORIES.find((c) => c.id === padraoCatFilter)?.label
                      } na Planilha`}
                </button>
                <button
                  type="button"
                  onClick={closePadraoModal}
                  className="bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs px-5 py-2 rounded-xl cursor-pointer whitespace-nowrap"
                >
                  Concluir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
