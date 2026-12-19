import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  CheckCircle2,
  Circle,
  Download,
  LayoutGrid,
  ListPlus,
  Minus,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_COMPRAS_SUPERMERCADO,
  SUBCATEGORIAS_POR_CATEGORIA,
} from '../data/defaultCompras';
import { ColumnFilterHeader, type ColumnFilterOption } from './ColumnFilterHeader';
import type { ShoppingCategory, ShoppingItem } from '../types';

const SHOPPING_CATEGORIES: {
  id: ShoppingCategory;
  label: string;
}[] = [
  { id: 'mercado', label: 'Supermercado' },
  { id: 'farmacia', label: 'Farmácia' },
  { id: 'casa', label: 'Casa & Limpeza' },
  { id: 'pet', label: 'Pet' },
  { id: 'eletronicos', label: 'Eletrônicos' },
  { id: 'outros', label: 'Outros' },
];

type SortColumn =
  | 'nome'
  | 'categoria'
  | 'subcategoria'
  | 'qtd'
  | 'preco'
  | 'total'
  | 'prioridade'
  | 'observacoes'
  | 'status'
  | 'default';

function extractQuantityNumber(qtd: string): number {
  const trimmed = qtd.trim();
  if (!trimmed) return 0;
  const match = trimmed.match(/^(\d+(?:[.,]\d+)?)/);
  if (!match) return 1;
  const parsed = Number(match[1].replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function adjustQuantityString(qtd: string, delta: number): string {
  if (!qtd.trim()) {
    return delta > 0 ? '1 un' : '';
  }
  const match = qtd.match(/^(\s*)(\d+(?:[.,]\d+)?)(.*)$/);
  if (!match) {
    return delta > 0 ? '2 un' : '1 un';
  }
  const [, prefix, numStr, suffix] = match;
  const usesComma = numStr.includes(',');
  const current = Number(numStr.replace(',', '.'));
  if (!Number.isFinite(current)) return '1 un';

  const minVal = Number.isInteger(current) ? 1 : 0.5;
  const nextRaw = Math.round((current + delta) * 100) / 100;
  const nextVal = delta < 0 ? Math.max(minVal, nextRaw) : nextRaw;
  const formatted = usesComma
    ? String(nextVal).replace('.', ',')
    : String(nextVal);
  return `${prefix}${formatted}${suffix || ' un'}`;
}

function getItemUnitPrice(item: Pick<ShoppingItem, 'precoEstimado'>): number {
  return item.precoEstimado && item.precoEstimado > 0 ? item.precoEstimado : 0;
}

function getItemTotalPrice(item: Pick<ShoppingItem, 'quantidade' | 'precoEstimado'>): number {
  const unit = getItemUnitPrice(item);
  if (unit <= 0) return 0;
  return Math.round(extractQuantityNumber(item.quantidade) * unit * 100) / 100;
}

interface ComprasTabProps {
  comprasList: ShoppingItem[];
  listaPadrao: ShoppingItem[];
  onSaveCompras: (next: ShoppingItem[]) => void;
  onSaveListaPadrao: (next: ShoppingItem[]) => void;
  onToggleCompra: (id: number) => void;
  onRequestConfirm: (message: string, onConfirm: () => void) => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

interface SpreadsheetRowProps {
  index: number;
  item: ShoppingItem;
  isSelected: boolean;
  onToggleSelect: (id: number) => void;
  onToggleCompra: (id: number) => void;
  onUpdateField: (id: number, patch: Partial<ShoppingItem>) => void;
  onEditModal: (item: ShoppingItem) => void;
  onDelete: (item: ShoppingItem) => void;
}

const SpreadsheetRow: React.FC<SpreadsheetRowProps> = ({
  index,
  item,
  isSelected,
  onToggleSelect,
  onToggleCompra,
  onUpdateField,
  onEditModal,
  onDelete,
}) => {
  const [draftNome, setDraftNome] = useState(item.nome);
  const [draftSubcat, setDraftSubcat] = useState(item.subcategoria || '');
  const [draftQtd, setDraftQtd] = useState(item.quantidade);
  const [draftPreco, setDraftPreco] = useState(
    item.precoEstimado && item.precoEstimado > 0 ? item.precoEstimado.toFixed(2) : ''
  );
  const [draftObs, setDraftObs] = useState(item.observacoes || '');

  useEffect(() => {
    setDraftNome(item.nome);
  }, [item.nome]);

  useEffect(() => {
    setDraftSubcat(item.subcategoria || '');
  }, [item.subcategoria]);

  useEffect(() => {
    setDraftQtd(item.quantidade);
  }, [item.quantidade]);

  useEffect(() => {
    setDraftPreco(
      item.precoEstimado && item.precoEstimado > 0 ? item.precoEstimado.toFixed(2) : ''
    );
  }, [item.precoEstimado]);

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

  const commitQtd = () => {
    const clean = draftQtd.trim();
    setDraftQtd(clean);
    if (clean !== item.quantidade) {
      onUpdateField(item.id, { quantidade: clean });
    }
  };

  const handleStepQtd = (delta: number) => {
    const nextQtd = adjustQuantityString(draftQtd || item.quantidade, delta);
    setDraftQtd(nextQtd);
    if (nextQtd !== item.quantidade) {
      onUpdateField(item.id, { quantidade: nextQtd });
    }
  };

  const commitPreco = () => {
    const raw = draftPreco.trim().replace(',', '.');
    if (!raw) {
      if (item.precoEstimado !== undefined) {
        onUpdateField(item.id, { precoEstimado: undefined });
      }
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setDraftPreco(
        item.precoEstimado && item.precoEstimado > 0 ? item.precoEstimado.toFixed(2) : ''
      );
      return;
    }
    const rounded = Math.round(parsed * 100) / 100;
    setDraftPreco(rounded.toFixed(2));
    if (rounded !== item.precoEstimado) {
      onUpdateField(item.id, { precoEstimado: rounded });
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
      setDraftQtd(item.quantidade);
      setDraftPreco(
        item.precoEstimado && item.precoEstimado > 0 ? item.precoEstimado.toFixed(2) : ''
      );
      setDraftObs(item.observacoes || '');
      e.currentTarget.blur();
    }
  };

  const liveUnitPrice = useMemo(() => {
    const parsed = Number(draftPreco.trim().replace(',', '.'));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [draftPreco]);

  const liveRowTotal = useMemo(() => {
    if (liveUnitPrice <= 0) return 0;
    return Math.round(extractQuantityNumber(draftQtd) * liveUnitPrice * 100) / 100;
  }, [draftQtd, liveUnitPrice]);

  const isUrgente = item.prioridade === 'urgente' && !item.comprado;

  return (
    <tr
      className={`group border-b border-slate-800/90 transition-colors ${
        isSelected
          ? 'bg-orange-500/15 hover:bg-orange-500/20'
          : item.comprado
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
              ? 'bg-orange-600 text-white font-bold'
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
          onClick={() => onToggleCompra(item.id)}
          aria-pressed={item.comprado}
          className={`w-full flex items-center gap-1.5 px-2 py-1 rounded text-xs font-semibold cursor-pointer transition whitespace-nowrap ${
            item.comprado
              ? 'text-emerald-400 hover:bg-emerald-500/10'
              : 'text-orange-300 hover:bg-orange-500/10'
          }`}
          title={item.comprado ? 'Marcar como pendente' : 'Marcar como comprado'}
        >
          {item.comprado ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Circle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{item.comprado ? 'Comprado' : 'Pendente'}</span>
        </button>
      </td>

      {/* Produto / Item */}
      <td className="min-w-[195px] p-0 border-r border-slate-800/80">
        <input
          type="text"
          value={draftNome}
          onChange={(e) => setDraftNome(e.target.value)}
          onBlur={commitNome}
          onKeyDown={handleEnterCommit}
          aria-label={`Produto linha ${index + 1}`}
          className={`w-full h-9 px-3 bg-transparent text-sm font-medium focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500 ${
            item.comprado ? 'line-through text-slate-500' : 'text-white'
          }`}
        />
      </td>

      {/* Categoria */}
      <td className="w-32 p-0 border-r border-slate-800/80">
        <select
          value={item.categoria}
          onChange={(e) =>
            onUpdateField(item.id, { categoria: e.target.value as ShoppingCategory })
          }
          aria-label={`Categoria linha ${index + 1}`}
          className={`w-full h-9 px-2 bg-transparent text-xs font-medium focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500 cursor-pointer ${
            item.comprado ? 'text-slate-500' : 'text-slate-200'
          }`}
        >
          {SHOPPING_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id} className="bg-slate-950 text-white">
              {c.label}
            </option>
          ))}
        </select>
      </td>

      {/* Subcategoria */}
      <td className="w-44 p-0 border-r border-slate-800/80">
        <input
          type="text"
          list={`subcats-${item.categoria}`}
          value={draftSubcat}
          onChange={(e) => setDraftSubcat(e.target.value)}
          onBlur={commitSubcat}
          onKeyDown={handleEnterCommit}
          placeholder="Subcategoria..."
          aria-label={`Subcategoria linha ${index + 1}`}
          className={`w-full h-9 px-2.5 bg-transparent text-xs placeholder:text-slate-600 focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500 ${
            item.comprado ? 'text-slate-500' : 'text-orange-200/90'
          }`}
        />
      </td>

      {/* Quantidade com - e + cada lado */}
      <td className="w-40 p-0 border-r border-slate-800/80">
        <div className="flex items-center h-9 px-1 gap-0.5">
          <button
            type="button"
            onClick={() => handleStepQtd(-1)}
            aria-label={`Diminuir quantidade linha ${index + 1}`}
            className="w-6 h-7 shrink-0 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer transition"
            title="Diminuir quantidade"
          >
            <Minus className="w-3 h-3" />
          </button>
          <input
            type="text"
            value={draftQtd}
            onChange={(e) => setDraftQtd(e.target.value)}
            onBlur={commitQtd}
            onKeyDown={handleEnterCommit}
            aria-label={`Quantidade linha ${index + 1}`}
            className={`min-w-0 flex-1 h-9 px-1 bg-transparent text-xs font-mono tabular-nums text-center focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500 ${
              item.comprado ? 'text-slate-500' : 'text-slate-200'
            }`}
          />
          <button
            type="button"
            onClick={() => handleStepQtd(1)}
            aria-label={`Aumentar quantidade linha ${index + 1}`}
            className="w-6 h-7 shrink-0 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer transition"
            title="Aumentar quantidade"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </td>

      {/* Preço do Produto (R$) */}
      <td className="w-28 p-0 border-r border-slate-800/80">
        <input
          type="text"
          inputMode="decimal"
          value={draftPreco}
          onChange={(e) => setDraftPreco(e.target.value)}
          onBlur={commitPreco}
          onKeyDown={handleEnterCommit}
          placeholder="0,00"
          aria-label={`Preço do produto linha ${index + 1}`}
          className={`w-full h-9 px-3 bg-transparent text-xs font-mono tabular-nums text-right placeholder:text-slate-600 focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500 ${
            item.comprado ? 'text-slate-500' : 'text-cyan-300'
          }`}
        />
      </td>

      {/* Valor Total (Quantidade * Preço) */}
      <td
        className={`w-28 px-3 py-1.5 text-right font-mono text-xs tabular-nums border-r border-slate-800/80 whitespace-nowrap select-none ${
          item.comprado
            ? 'text-slate-500'
            : liveRowTotal > 0
              ? 'text-emerald-300 font-semibold'
              : 'text-slate-600'
        }`}
      >
        {liveRowTotal > 0 ? `R$ ${liveRowTotal.toFixed(2)}` : '—'}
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
          className={`w-full h-9 px-2 bg-transparent text-xs font-semibold focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500 cursor-pointer ${
            item.comprado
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

      {/* Observações */}
      <td className="min-w-[130px] p-0 border-r border-slate-800/80">
        <input
          type="text"
          value={draftObs}
          onChange={(e) => setDraftObs(e.target.value)}
          onBlur={commitObs}
          onKeyDown={handleEnterCommit}
          placeholder="—"
          aria-label={`Observações linha ${index + 1}`}
          className={`w-full h-9 px-3 bg-transparent text-xs placeholder:text-slate-600 focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500 ${
            item.comprado ? 'text-slate-500' : 'text-slate-300'
          }`}
        />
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
            title="Excluir linha"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
};

const MobileCompraCard: React.FC<SpreadsheetRowProps> = ({
  index,
  item,
  isSelected,
  onToggleSelect,
  onToggleCompra,
  onUpdateField,
  onEditModal,
  onDelete,
}) => {
  const [draftQtd, setDraftQtd] = useState(item.quantidade);
  const [draftPreco, setDraftPreco] = useState(
    item.precoEstimado && item.precoEstimado > 0 ? item.precoEstimado.toFixed(2) : ''
  );

  useEffect(() => {
    setDraftQtd(item.quantidade);
  }, [item.quantidade]);

  useEffect(() => {
    setDraftPreco(
      item.precoEstimado && item.precoEstimado > 0 ? item.precoEstimado.toFixed(2) : ''
    );
  }, [item.precoEstimado]);

  const commitQtd = () => {
    const clean = draftQtd.trim();
    setDraftQtd(clean);
    if (clean !== item.quantidade) {
      onUpdateField(item.id, { quantidade: clean });
    }
  };

  const handleStepQtd = (delta: number) => {
    const nextQtd = adjustQuantityString(draftQtd || item.quantidade, delta);
    setDraftQtd(nextQtd);
    if (nextQtd !== item.quantidade) {
      onUpdateField(item.id, { quantidade: nextQtd });
    }
  };

  const commitPreco = () => {
    const raw = draftPreco.trim().replace(',', '.');
    if (!raw) {
      if (item.precoEstimado !== undefined) {
        onUpdateField(item.id, { precoEstimado: undefined });
      }
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setDraftPreco(
        item.precoEstimado && item.precoEstimado > 0 ? item.precoEstimado.toFixed(2) : ''
      );
      return;
    }
    const rounded = Math.round(parsed * 100) / 100;
    setDraftPreco(rounded.toFixed(2));
    if (rounded !== item.precoEstimado) {
      onUpdateField(item.id, { precoEstimado: rounded });
    }
  };

  const liveUnitPrice = useMemo(() => {
    const parsed = Number(draftPreco.trim().replace(',', '.'));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [draftPreco]);

  const liveRowTotal = useMemo(() => {
    if (liveUnitPrice <= 0) return 0;
    return Math.round(extractQuantityNumber(draftQtd) * liveUnitPrice * 100) / 100;
  }, [draftQtd, liveUnitPrice]);

  const catLabel =
    SHOPPING_CATEGORIES.find((c) => c.id === item.categoria)?.label || item.categoria;
  const isUrgente = item.prioridade === 'urgente' && !item.comprado;

  return (
    <div
      className={`rounded-2xl border p-3.5 space-y-3 transition-colors ${
        isSelected
          ? 'bg-orange-500/15 border-orange-500/50'
          : item.comprado
            ? 'bg-slate-950/60 border-slate-800/70 opacity-80'
            : 'bg-slate-900/80 border-slate-800'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onToggleSelect(item.id)}
            aria-pressed={isSelected}
            aria-label={`Selecionar item ${index + 1}`}
            className={`w-7 h-7 mt-0.5 rounded-lg border font-mono text-[11px] flex items-center justify-center shrink-0 cursor-pointer transition ${
              isSelected
                ? 'bg-orange-600 border-orange-500 text-white font-bold'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            {isSelected ? <Check className="w-3.5 h-3.5" /> : index + 1}
          </button>

          <div className="min-w-0">
            <button
              type="button"
              onClick={() => onToggleCompra(item.id)}
              className={`text-left font-bold text-sm leading-snug break-words cursor-pointer ${
                item.comprado ? 'line-through text-slate-400' : 'text-white'
              }`}
            >
              {item.nome}
            </button>
            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px]">
              <span className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-slate-300 font-medium">
                {catLabel}
              </span>
              {item.subcategoria && (
                <span className="px-2 py-0.5 rounded-md bg-orange-500/10 border border-orange-500/20 text-orange-200/90">
                  {item.subcategoria}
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
            onClick={() => onToggleCompra(item.id)}
            aria-pressed={item.comprado}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
              item.comprado
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                : 'bg-orange-500/15 border-orange-500/30 text-orange-300'
            }`}
          >
            {item.comprado ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <Circle className="w-3.5 h-3.5" />
            )}
            <span>{item.comprado ? 'Comprado' : 'Pendente'}</span>
          </button>
          <button
            type="button"
            onClick={() => onEditModal(item)}
            className="p-2 text-slate-400 hover:text-amber-400 cursor-pointer"
            title="Editar item"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(item)}
            className="p-2 text-slate-400 hover:text-rose-400 cursor-pointer"
            title="Excluir item"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-2 items-center pt-2 border-t border-slate-800/80">
        <div className="col-span-5 flex items-center bg-slate-950 border border-slate-800 rounded-xl h-9 px-1">
          <button
            type="button"
            onClick={() => handleStepQtd(-1)}
            aria-label={`Diminuir quantidade ${item.nome}`}
            className="w-8 h-7 rounded-lg flex items-center justify-center text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <input
            type="text"
            value={draftQtd}
            onChange={(e) => setDraftQtd(e.target.value)}
            onBlur={commitQtd}
            placeholder="Qtd"
            aria-label={`Quantidade ${item.nome}`}
            className="min-w-0 flex-1 bg-transparent text-xs font-mono tabular-nums text-center text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={() => handleStepQtd(1)}
            aria-label={`Aumentar quantidade ${item.nome}`}
            className="w-8 h-7 rounded-lg flex items-center justify-center text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="col-span-4 relative">
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-500 pointer-events-none">
            R$
          </span>
          <input
            type="text"
            inputMode="decimal"
            value={draftPreco}
            onChange={(e) => setDraftPreco(e.target.value)}
            onBlur={commitPreco}
            placeholder="0,00"
            aria-label={`Preço ${item.nome}`}
            className="w-full h-9 bg-slate-950 border border-slate-800 rounded-xl pl-7 pr-2 text-xs font-mono tabular-nums text-right text-cyan-300 placeholder:text-slate-600 focus:outline-none focus:border-orange-500"
          />
        </div>

        <div className="col-span-3 text-right">
          <span className="block text-[10px] uppercase text-slate-500">Total</span>
          <span
            className={`text-xs font-mono tabular-nums font-bold ${
              liveRowTotal > 0 ? 'text-emerald-300' : 'text-slate-500'
            }`}
          >
            {liveRowTotal > 0 ? `R$ ${liveRowTotal.toFixed(2)}` : '—'}
          </span>
        </div>
      </div>

      {item.observacoes && (
        <p className="text-[11px] text-slate-400 bg-slate-950/70 rounded-lg px-2.5 py-1.5 border border-slate-800/70">
          {item.observacoes}
        </p>
      )}
    </div>
  );
};

export const ComprasTab: React.FC<ComprasTabProps> = ({
  comprasList,
  listaPadrao,
  onSaveCompras,
  onSaveListaPadrao,
  onToggleCompra,
  onRequestConfirm,
  onNotify,
}) => {
  const [catFilter, setCatFilter] = useState<'todas' | ShoppingCategory>('todas');
  const [subcatFilter, setSubcatFilter] = useState<string>('todas');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'pendentes' | 'comprados'>('todos');
  const [nomeFilter, setNomeFilter] = useState<string>('todas');
  const [qtdFilter, setQtdFilter] = useState<string>('todas');
  const [precoFilter, setPrecoFilter] = useState<string>('todas');
  const [totalFilter, setTotalFilter] = useState<string>('todas');
  const [prioridadeFilter, setPrioridadeFilter] = useState<'todas' | 'normal' | 'urgente'>('todas');
  const [obsFilter, setObsFilter] = useState<string>('todas');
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

  // Nova linha rápida estilo Excel (no topo da planilha — inicia em branco)
  const [newNome, setNewNome] = useState('');
  const [newCat, setNewCat] = useState<ShoppingCategory | ''>('');
  const [newSubcat, setNewSubcat] = useState('');
  const [newQtd, setNewQtd] = useState('');
  const [newPreco, setNewPreco] = useState('');
  const [newPrioridade, setNewPrioridade] = useState<'normal' | 'urgente' | ''>('');
  const [newObs, setNewObs] = useState('');

  // Modal de edição/inclusão completa
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState<ShoppingCategory>('mercado');
  const [subcategoria, setSubcategoria] = useState('Mercearia e Despensa');
  const [quantidade, setQuantidade] = useState('1 un');
  const [precoEstimado, setPrecoEstimado] = useState('');
  const [prioridade, setPrioridade] = useState<'normal' | 'urgente'>('normal');
  const [observacoes, setObservacoes] = useState('');

  // Modal de edição da Lista Padrão
  const [padraoModalOpen, setPadraoModalOpen] = useState(false);
  const [padraoCatFilter, setPadraoCatFilter] = useState<'todas' | ShoppingCategory>('todas');
  const [draftPadrao, setDraftPadrao] = useState<ShoppingItem[]>([]);
  const [padraoNewNome, setPadraoNewNome] = useState('');
  const [padraoNewCat, setPadraoNewCat] = useState<ShoppingCategory>('mercado');
  const [padraoNewSubcat, setPadraoNewSubcat] = useState('');
  const [padraoNewObs, setPadraoNewObs] = useState('');
  const [padraoLastSavedAt, setPadraoLastSavedAt] = useState<string>('');

  const availableSubcategories = useMemo(() => {
    const set = new Set<string>();
    if (catFilter !== 'todas') {
      for (const s of SUBCATEGORIAS_POR_CATEGORIA[catFilter]) {
        set.add(s);
      }
    }
    for (const item of comprasList) {
      if (catFilter !== 'todas' && item.categoria !== catFilter) continue;
      const sub = item.subcategoria?.trim();
      if (sub) set.add(sub);
    }
    return Array.from(set);
  }, [comprasList, catFilter]);

  const summary = useMemo(() => {
    let pendentes = 0;
    let comprados = 0;
    let totalEstimadoPendente = 0;
    let totalGasto = 0;
    for (const item of comprasList) {
      const rowTotal = getItemTotalPrice(item);
      totalGasto += rowTotal;
      if (item.comprado) {
        comprados += 1;
      } else {
        pendentes += 1;
        totalEstimadoPendente += rowTotal;
      }
    }
    return {
      total: comprasList.length,
      pendentes,
      comprados,
      totalEstimadoPendente: Math.round(totalEstimadoPendente * 100) / 100,
      totalGasto: Math.round(totalGasto * 100) / 100,
    };
  }, [comprasList]);

  const columnFilterOptions = useMemo(() => {
    const scope =
      catFilter === 'todas'
        ? comprasList
        : comprasList.filter((item) => item.categoria === catFilter);

    const namesSet = new Set<string>();
    const qtdSet = new Set<string>();
    let hasEmptyQtd = false;
    const precoSet = new Set<number>();
    let hasWithPrice = false;
    let hasNoPrice = false;
    const totalSet = new Set<number>();
    let hasWithTotal = false;
    let hasNoTotal = false;
    const obsSet = new Set<string>();
    let hasWithObs = false;
    let hasNoObs = false;

    for (const item of scope) {
      if (item.nome.trim()) namesSet.add(item.nome.trim());
      const q = item.quantidade.trim();
      if (q) qtdSet.add(q);
      else hasEmptyQtd = true;

      const unit = getItemUnitPrice(item);
      if (unit > 0) {
        hasWithPrice = true;
        precoSet.add(unit);
      } else {
        hasNoPrice = true;
      }

      const rowTot = getItemTotalPrice(item);
      if (rowTot > 0) {
        hasWithTotal = true;
        totalSet.add(rowTot);
      } else {
        hasNoTotal = true;
      }

      const obs = item.observacoes?.trim();
      if (obs) {
        hasWithObs = true;
        obsSet.add(obs);
      } else {
        hasNoObs = true;
      }
    }

    const nomeOpts: ColumnFilterOption[] = Array.from(namesSet)
      .sort((a, b) => a.localeCompare(b, 'pt-BR'))
      .map((n) => ({ value: n, label: n }));

    const qtdOpts: ColumnFilterOption[] = [];
    if (hasEmptyQtd) qtdOpts.push({ value: '__EMPTY__', label: '(Em branco)' });
    for (const q of Array.from(qtdSet).sort((a, b) => a.localeCompare(b, 'pt-BR'))) {
      qtdOpts.push({ value: q, label: q });
    }

    const precoOpts: ColumnFilterOption[] = [];
    if (hasWithPrice) precoOpts.push({ value: '__COM__', label: '(Com preço)' });
    if (hasNoPrice) precoOpts.push({ value: '__SEM__', label: '(Sem preço)' });
    for (const p of Array.from(precoSet).sort((a, b) => a - b)) {
      precoOpts.push({ value: p.toFixed(2), label: `R$ ${p.toFixed(2)}` });
    }

    const totalOpts: ColumnFilterOption[] = [];
    if (hasWithTotal) totalOpts.push({ value: '__COM__', label: '(Com valor)' });
    if (hasNoTotal) totalOpts.push({ value: '__SEM__', label: '(Sem valor)' });
    for (const t of Array.from(totalSet).sort((a, b) => a - b)) {
      totalOpts.push({ value: t.toFixed(2), label: `R$ ${t.toFixed(2)}` });
    }

    const obsOpts: ColumnFilterOption[] = [];
    if (hasWithObs) obsOpts.push({ value: '__COM__', label: '(Com obs.)' });
    if (hasNoObs) obsOpts.push({ value: '__SEM__', label: '(Sem obs.)' });
    for (const o of Array.from(obsSet).sort((a, b) => a.localeCompare(b, 'pt-BR'))) {
      obsOpts.push({ value: o, label: o });
    }

    return { nomeOpts, qtdOpts, precoOpts, totalOpts, obsOpts };
  }, [comprasList, catFilter]);

  const hasAnyActiveFilter =
    catFilter !== 'todas' ||
    subcatFilter !== 'todas' ||
    statusFilter !== 'todos' ||
    nomeFilter !== 'todas' ||
    qtdFilter !== 'todas' ||
    precoFilter !== 'todas' ||
    totalFilter !== 'todas' ||
    prioridadeFilter !== 'todas' ||
    obsFilter !== 'todas' ||
    searchTerm.trim().length > 0;

  const clearAllFilters = () => {
    setCatFilter('todas');
    setSubcatFilter('todas');
    setStatusFilter('todos');
    setNomeFilter('todas');
    setQtdFilter('todas');
    setPrecoFilter('todas');
    setTotalFilter('todas');
    setPrioridadeFilter('todas');
    setObsFilter('todas');
    setSearchTerm('');
  };

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = comprasList.filter((item) => {
      if (catFilter !== 'todas' && item.categoria !== catFilter) return false;
      if (subcatFilter !== 'todas' && (item.subcategoria || '').trim() !== subcatFilter) {
        return false;
      }
      if (statusFilter === 'pendentes' && item.comprado) return false;
      if (statusFilter === 'comprados' && !item.comprado) return false;
      if (nomeFilter !== 'todas' && item.nome.trim() !== nomeFilter) return false;
      if (qtdFilter !== 'todas') {
        const cleanQtd = item.quantidade.trim();
        if (qtdFilter === '__EMPTY__' ? cleanQtd !== '' : cleanQtd !== qtdFilter) {
          return false;
        }
      }
      if (precoFilter !== 'todas') {
        const unit = getItemUnitPrice(item);
        if (precoFilter === '__COM__' && unit <= 0) return false;
        else if (precoFilter === '__SEM__' && unit > 0) return false;
        else if (
          precoFilter !== '__COM__' &&
          precoFilter !== '__SEM__' &&
          unit.toFixed(2) !== precoFilter
        ) {
          return false;
        }
      }
      if (totalFilter !== 'todas') {
        const rowTot = getItemTotalPrice(item);
        if (totalFilter === '__COM__' && rowTot <= 0) return false;
        else if (totalFilter === '__SEM__' && rowTot > 0) return false;
        else if (
          totalFilter !== '__COM__' &&
          totalFilter !== '__SEM__' &&
          rowTot.toFixed(2) !== totalFilter
        ) {
          return false;
        }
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
      if (q) {
        const hit =
          item.nome.toLowerCase().includes(q) ||
          (item.subcategoria || '').toLowerCase().includes(q) ||
          (item.observacoes || '').toLowerCase().includes(q) ||
          item.quantidade.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortCol === 'default') {
        if (a.comprado !== b.comprado) return a.comprado ? 1 : -1;
        if (a.prioridade === 'urgente' && b.prioridade !== 'urgente') return -1;
        if (a.prioridade !== 'urgente' && b.prioridade === 'urgente') return 1;
        const aSeeded = a.id >= 10000 && a.id < 100000;
        const bSeeded = b.id >= 10000 && b.id < 100000;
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
      if (sortCol === 'qtd') {
        return (extractQuantityNumber(a.quantidade) - extractQuantityNumber(b.quantidade)) * mult;
      }
      if (sortCol === 'preco') {
        return (getItemUnitPrice(a) - getItemUnitPrice(b)) * mult;
      }
      if (sortCol === 'total') {
        return (getItemTotalPrice(a) - getItemTotalPrice(b)) * mult;
      }
      if (sortCol === 'prioridade') {
        const pa = a.prioridade === 'urgente' ? 1 : 0;
        const pb = b.prioridade === 'urgente' ? 1 : 0;
        return (pa - pb) * mult;
      }
      if (sortCol === 'observacoes') {
        return (a.observacoes || '').localeCompare(b.observacoes || '', 'pt-BR') * mult;
      }
      if (sortCol === 'status') {
        return ((a.comprado ? 1 : 0) - (b.comprado ? 1 : 0)) * mult;
      }
      return 0;
    });
  }, [
    comprasList,
    catFilter,
    subcatFilter,
    statusFilter,
    nomeFilter,
    qtdFilter,
    precoFilter,
    totalFilter,
    prioridadeFilter,
    obsFilter,
    searchTerm,
    sortCol,
    sortDir,
  ]);

  const filteredTotals = useMemo(() => {
    let total = 0;
    let pendente = 0;
    for (const item of filteredItems) {
      const rowTotal = getItemTotalPrice(item);
      total += rowTotal;
      if (!item.comprado) pendente += rowTotal;
    }
    return {
      total: Math.round(total * 100) / 100,
      pendente: Math.round(pendente * 100) / 100,
    };
  }, [filteredItems]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedItems = useMemo(
    () => comprasList.filter((i) => selectedSet.has(i.id)),
    [comprasList, selectedSet]
  );
  const selectedTotalValue = useMemo(
    () =>
      Math.round(
        selectedItems.reduce((acc, item) => acc + getItemTotalPrice(item), 0) * 100
      ) / 100,
    [selectedItems]
  );
  const allFilteredSelected =
    filteredItems.length > 0 && filteredItems.every((item) => selectedSet.has(item.id));

  const newRowPreviewTotal = useMemo(() => {
    const parsed = Number(newPreco.trim().replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.round(extractQuantityNumber(newQtd) * parsed * 100) / 100;
  }, [newQtd, newPreco]);

  const modalPreviewTotal = useMemo(() => {
    const parsed = Number(precoEstimado.trim().replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.round(extractQuantityNumber(quantidade) * parsed * 100) / 100;
  }, [quantidade, precoEstimado]);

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
      <ArrowUp className="w-3 h-3 text-orange-400" />
    ) : (
      <ArrowDown className="w-3 h-3 text-orange-400" />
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

  const handleBulkSetStatus = (comprado: boolean) => {
    if (selectedItems.length === 0) return;
    const now = new Date();
    const stamp = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    const updated = comprasList.map((item) =>
      selectedSet.has(item.id)
        ? { ...item, comprado, compradoEm: comprado ? stamp : undefined }
        : item
    );
    onSaveCompras(updated);
    onNotify(
      `${selectedItems.length} ite${selectedItems.length === 1 ? 'm marcado' : 'ns marcados'} como ${
        comprado ? 'comprado(s)' : 'pendente(s)'
      }.`,
      'success'
    );
    setSelectedIds([]);
  };

  const handleBulkDelete = () => {
    if (selectedItems.length === 0) return;
    onRequestConfirm(
      `Remover os ${selectedItems.length} ite${selectedItems.length === 1 ? 'm selecionado' : 'ns selecionados'} da planilha?`,
      () => {
        onSaveCompras(comprasList.filter((i) => !selectedSet.has(i.id)));
        onNotify(`${selectedItems.length} item(ns) removido(s).`, 'info');
        setSelectedIds([]);
      }
    );
  };

  const handleInlineRowAdd = () => {
    const cleanName = newNome.trim();
    if (!cleanName) {
      onNotify('Digite o nome do produto para incluir na planilha.', 'error');
      return;
    }
    const parsedPrice = Number(newPreco.trim().replace(',', '.'));
    const validPrice =
      Number.isFinite(parsedPrice) && parsedPrice > 0
        ? Math.round(parsedPrice * 100) / 100
        : undefined;

    const novo: ShoppingItem = {
      id: Date.now(),
      nome: cleanName,
      categoria: newCat || 'mercado',
      subcategoria: newSubcat.trim() || undefined,
      quantidade: newQtd.trim(),
      precoEstimado: validPrice,
      prioridade: newPrioridade || 'normal',
      observacoes: newObs.trim() || undefined,
      comprado: false,
    };
    onSaveCompras([novo, ...comprasList]);
    setNewNome('');
    setNewCat('');
    setNewSubcat('');
    setNewQtd('');
    setNewPreco('');
    setNewPrioridade('');
    setNewObs('');
    onNotify(`"${cleanName}" adicionado à planilha!`, 'success');
  };

  const handleNewRowKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleInlineRowAdd();
    }
  };

  const handleUpdateField = (id: number, patch: Partial<ShoppingItem>) => {
    const updated = comprasList.map((item) =>
      item.id === id ? { ...item, ...patch } : item
    );
    onSaveCompras(updated);
  };

  const buildZeroedListaPadrao = (
    source: ShoppingItem[],
    useFreshIds = false
  ): ShoppingItem[] => {
    const baseId = useFreshIds ? Date.now() : 10001;
    return source.map((item, idx) => ({
      id: baseId + idx,
      nome: item.nome,
      categoria: item.categoria,
      subcategoria: item.subcategoria,
      quantidade: '',
      precoEstimado: undefined,
      prioridade: 'normal',
      observacoes: item.observacoes,
      comprado: false,
      compradoEm: undefined,
    }));
  };

  const normalizeListaPadrao = (list: ShoppingItem[]): ShoppingItem[] =>
    list
      .filter((item) => item.nome.trim().length > 0)
      .map((item, idx) => ({
        id: item.id || Date.now() + idx,
        nome: item.nome.trim(),
        categoria: item.categoria,
        subcategoria: item.subcategoria?.trim() || undefined,
        quantidade: '',
        prioridade: 'normal' as const,
        observacoes: item.observacoes?.trim() || undefined,
        comprado: false,
      }));

  const commitDraftPadrao = (nextList: ShoppingItem[]) => {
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
    targetCategory: 'todas' | ShoppingCategory,
    sourceList: ShoppingItem[]
  ) => {
    const catLabel =
      targetCategory === 'todas'
        ? 'Todas as Categorias'
        : SHOPPING_CATEGORIES.find((c) => c.id === targetCategory)?.label || targetCategory;

    const categoryItems =
      targetCategory === 'todas'
        ? sourceList
        : sourceList.filter((item) => item.categoria === targetCategory);

    if (categoryItems.length === 0) {
      onNotify(
        `Nenhum item salvo na Lista Padrão para ${catLabel}. Clique no lápis para cadastrar.`,
        'info'
      );
      return;
    }

    const applyZeroed = () => {
      if (targetCategory === 'todas') {
        const zeroed = buildZeroedListaPadrao(categoryItems, false);
        onSaveCompras(zeroed);
        setSelectedIds([]);
        onNotify(
          `Lista Padrão carregada zerada (${zeroed.length} itens sem preços e sem QTD)!`,
          'success'
        );
      } else {
        const preservedOtherCats = comprasList.filter(
          (item) => item.categoria !== targetCategory
        );
        const zeroedCat = buildZeroedListaPadrao(categoryItems, true);
        onSaveCompras([...preservedOtherCats, ...zeroedCat]);
        setSelectedIds([]);
        setCatFilter(targetCategory);
        setSubcatFilter('todas');
        onNotify(
          `Lista Padrão de ${catLabel} restaurada zerada (${zeroedCat.length} itens)!`,
          'success'
        );
      }
    };

    const existingInTarget =
      targetCategory === 'todas'
        ? comprasList.length
        : comprasList.filter((item) => item.categoria === targetCategory).length;

    if (existingInTarget === 0) {
      applyZeroed();
    } else {
      onRequestConfirm(
        targetCategory === 'todas'
          ? 'Carregar toda a Lista Padrão zerada (sem preços e sem QTD)? Os itens atuais da planilha serão substituídos.'
          : `Restaurar a Lista Padrão salva de ${catLabel} zerada (${categoryItems.length} itens)? Os itens atuais de ${catLabel} na planilha serão substituídos.`,
        applyZeroed
      );
    }
  };

  const handleLoadListaPadrao = () => {
    const source = listaPadrao.length > 0 ? listaPadrao : DEFAULT_COMPRAS_SUPERMERCADO;
    restoreByCategoryToSheet(catFilter, source);
  };

  const openEditListaPadrao = () => {
    const source = listaPadrao.length > 0 ? listaPadrao : DEFAULT_COMPRAS_SUPERMERCADO;
    setDraftPadrao(source.map((item) => ({ ...item })));
    setPadraoCatFilter(catFilter);
    setPadraoNewCat(catFilter === 'todas' ? 'mercado' : catFilter);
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
    const nextList: ShoppingItem[] = [
      {
        id: Date.now(),
        nome: clean,
        categoria: padraoNewCat,
        subcategoria: padraoNewSubcat.trim() || undefined,
        quantidade: '',
        prioridade: 'normal',
        observacoes: padraoNewObs.trim() || undefined,
        comprado: false,
      },
      ...draftPadrao,
    ];
    commitDraftPadrao(nextList);
    setPadraoNewNome('');
    setPadraoNewSubcat('');
    setPadraoNewObs('');
    onNotify(`"${clean}" salvo automaticamente na categoria!`, 'success');
  };

  const handleCopyCurrentToPadrao = () => {
    const targetCat = padraoCatFilter;
    const sheetItems =
      targetCat === 'todas'
        ? comprasList
        : comprasList.filter((item) => item.categoria === targetCat);

    if (sheetItems.length === 0) {
      onNotify(
        targetCat === 'todas'
          ? 'A planilha atual está vazia.'
          : 'Não há itens desta categoria na planilha atual.',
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
        SHOPPING_CATEGORIES.find((c) => c.id === targetCat)?.label || targetCat;
      onNotify(
        `Categoria ${catLabel} (${copiedCat.length} itens) salva automaticamente!`,
        'success'
      );
    }
  };

  const handleRestoreSupermercadoPadrao = () => {
    const preservedOther = draftPadrao.filter((item) => item.categoria !== 'mercado');
    const defaultsZeroed = DEFAULT_COMPRAS_SUPERMERCADO.map((item) => ({ ...item }));
    commitDraftPadrao([...defaultsZeroed, ...preservedOther]);
    onNotify('55 itens originais de Supermercado restaurados e salvos!', 'success');
  };

  const closePadraoModal = () => {
    commitDraftPadrao(draftPadrao);
    setPadraoModalOpen(false);
  };

  const padraoCategoryCounts = useMemo(() => {
    const counts: Record<ShoppingCategory, number> = {
      mercado: 0,
      farmacia: 0,
      casa: 0,
      pet: 0,
      eletronicos: 0,
      outros: 0,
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

  const handleExportCsv = () => {
    if (filteredItems.length === 0) {
      onNotify('Nenhum item para exportar.', 'error');
      return;
    }
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const header = [
      '#',
      'Status',
      'Produto',
      'Categoria',
      'Subcategoria',
      'Quantidade',
      'Preco do Produto (R$)',
      'Valor Total (R$)',
      'Prioridade',
      'Observacoes',
      'Comprado Em',
    ].join(';');

    const rows = filteredItems.map((item, idx) => {
      const catLabel =
        SHOPPING_CATEGORIES.find((c) => c.id === item.categoria)?.label || item.categoria;
      const unitPrice = getItemUnitPrice(item);
      const totalPrice = getItemTotalPrice(item);
      const precoStr = unitPrice > 0 ? unitPrice.toFixed(2).replace('.', ',') : '';
      const totalStr = totalPrice > 0 ? totalPrice.toFixed(2).replace('.', ',') : '';
      return [
        String(idx + 1),
        item.comprado ? 'Comprado' : 'Pendente',
        escapeCsv(item.nome),
        escapeCsv(catLabel),
        escapeCsv(item.subcategoria || ''),
        escapeCsv(item.quantidade),
        precoStr,
        totalStr,
        item.prioridade === 'urgente' ? 'Urgente' : 'Normal',
        escapeCsv(item.observacoes || ''),
        escapeCsv(item.compradoEm || ''),
      ].join(';');
    });

    const totalRow = [
      'TOTAL',
      '',
      `${filteredItems.length} itens`,
      '',
      '',
      '',
      '',
      filteredTotals.total.toFixed(2).replace('.', ','),
      '',
      `Pendente: R$ ${filteredTotals.pendente.toFixed(2).replace('.', ',')}`,
      '',
    ].join(';');

    const csvContent = `\uFEFF${[header, ...rows, totalRow].join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lista-compras-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Planilha CSV exportada para abrir no Excel!', 'success');
  };

  const openAddModal = () => {
    const defaultCat = catFilter === 'todas' ? 'mercado' : catFilter;
    const defaultSub =
      subcatFilter !== 'todas'
        ? subcatFilter
        : SUBCATEGORIAS_POR_CATEGORIA[defaultCat][0] || '';
    setEditingId(null);
    setNome('');
    setCategoria(defaultCat);
    setSubcategoria(defaultSub);
    setQuantidade('');
    setPrecoEstimado('');
    setPrioridade('normal');
    setObservacoes('');
    setModalOpen(true);
  };

  const openEditModal = (item: ShoppingItem) => {
    setEditingId(item.id);
    setNome(item.nome);
    setCategoria(item.categoria);
    setSubcategoria(item.subcategoria || '');
    setQuantidade(item.quantidade);
    setPrecoEstimado(item.precoEstimado ? String(item.precoEstimado) : '');
    setPrioridade(item.prioridade || 'normal');
    setObservacoes(item.observacoes || '');
    setModalOpen(true);
  };

  const handleDelete = (item: ShoppingItem) => {
    onRequestConfirm(`Remover "${item.nome}" da lista de compras?`, () => {
      onSaveCompras(comprasList.filter((i) => i.id !== item.id));
      setSelectedIds((prev) => prev.filter((id) => id !== item.id));
      onNotify(`Item "${item.nome}" removido.`, 'info');
    });
  };

  const handleClearPurchased = () => {
    if (summary.comprados === 0) return;
    onRequestConfirm(
      `Remover os ${summary.comprados} ite${summary.comprados === 1 ? 'm já comprado' : 'ns já comprados'} da lista?`,
      () => {
        onSaveCompras(comprasList.filter((i) => !i.comprado));
        setSelectedIds([]);
        onNotify('Itens comprados removidos da planilha.', 'info');
      }
    );
  };

  const handleModalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nome.trim();
    if (!cleanName) return;
    const parsedPrice = Number(precoEstimado.replace(',', '.'));
    const validPrice =
      Number.isFinite(parsedPrice) && parsedPrice > 0
        ? Math.round(parsedPrice * 100) / 100
        : undefined;

    if (editingId !== null) {
      const updated = comprasList.map((item) =>
        item.id === editingId
          ? {
              ...item,
              nome: cleanName,
              categoria,
              subcategoria: subcategoria.trim() || undefined,
              quantidade: quantidade.trim(),
              precoEstimado: validPrice,
              prioridade,
              observacoes: observacoes.trim() || undefined,
            }
          : item
      );
      onSaveCompras(updated);
      onNotify('Item atualizado e sincronizado!', 'success');
    } else {
      const novo: ShoppingItem = {
        id: Date.now(),
        nome: cleanName,
        categoria,
        subcategoria: subcategoria.trim() || undefined,
        quantidade: quantidade.trim(),
        precoEstimado: validPrice,
        prioridade,
        observacoes: observacoes.trim() || undefined,
        comprado: false,
      };
      onSaveCompras([novo, ...comprasList]);
      onNotify(`"${cleanName}" adicionado à planilha!`, 'success');
    }
    setModalOpen(false);
  };

  return (
    <section className="space-y-5">
      {/* Datalists de Subcategorias por Categoria */}
      {SHOPPING_CATEGORIES.map((cat) => (
        <datalist key={cat.id} id={`subcats-${cat.id}`}>
          {SUBCATEGORIAS_POR_CATEGORIA[cat.id].map((sub) => (
            <option key={sub} value={sub} />
          ))}
        </datalist>
      ))}

      <header className="bg-slate-900/60 border border-slate-800/60 p-4 sm:p-6 rounded-2xl backdrop-blur-md shadow-xl flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
        <div className="min-w-0">
          <span className="text-[11px] sm:text-xs uppercase tracking-widest text-orange-400 font-bold">
            Lista da Casa · Modo Planilha Excel
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">Compras</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-stretch rounded-xl border border-slate-700 bg-slate-800 overflow-hidden max-w-full">
            <button
              type="button"
              onClick={handleLoadListaPadrao}
              className="hover:bg-slate-700 text-slate-200 text-xs font-semibold px-3 sm:px-3.5 py-2.5 transition flex items-center gap-2 cursor-pointer truncate"
              title="Restaurar Lista Padrão salva da categoria ativa (zerada, sem preços e sem QTD)"
            >
              <ListPlus className="w-4 h-4 text-orange-400 shrink-0" />
              <span className="truncate">
                {catFilter === 'todas'
                  ? 'Lista Padrão'
                  : `Lista Padrão · ${
                      SHOPPING_CATEGORIES.find((c) => c.id === catFilter)?.label || catFilter
                    }`}
              </span>
            </button>
            <button
              type="button"
              onClick={openEditListaPadrao}
              aria-label="Editar Lista Padrão"
              title="Editar itens da Lista Padrão por categoria"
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
          {summary.comprados > 0 && (
            <button
              type="button"
              onClick={handleClearPurchased}
              className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold px-3 sm:px-3.5 py-2.5 rounded-xl transition cursor-pointer whitespace-nowrap"
            >
              Limpar Comprados ({summary.comprados})
            </button>
          )}
          <button
            type="button"
            onClick={openAddModal}
            className="bg-orange-600 hover:bg-orange-500 text-white text-xs sm:text-sm font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl transition shadow-lg shadow-orange-600/20 flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Adicionar Item</span>
          </button>
        </div>
      </header>

      {/* RESUMO */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 sm:p-4">
          <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Total de Itens
          </span>
          <p className="text-xl sm:text-2xl font-extrabold text-white mt-1 font-mono tabular-nums">
            {summary.total}
          </p>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 sm:p-4">
          <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
            Faltam Comprar
          </span>
          <p className="text-xl sm:text-2xl font-extrabold text-white mt-1 font-mono tabular-nums">
            {summary.pendentes}
          </p>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 sm:p-4">
          <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
            Comprados
          </span>
          <p className="text-xl sm:text-2xl font-extrabold text-white mt-1 font-mono tabular-nums">
            {summary.comprados}
          </p>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 sm:p-4">
          <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-cyan-400 font-semibold">
            Total Gasto
          </span>
          <p className="text-xl sm:text-2xl font-extrabold text-white mt-1 font-mono tabular-nums">
            R$ {summary.totalGasto.toFixed(2)}
          </p>
        </div>
      </div>

      {/* FILTROS POR CATEGORIA, SUBCATEGORIA E BUSCA */}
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
                  ? 'bg-orange-600 border-orange-500 text-white'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              Todas
            </button>
            {SHOPPING_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCatFilter(c.id);
                  setSubcatFilter('todas');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                  catFilter === c.id
                    ? 'bg-orange-600 border-orange-500 text-white'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-slate-900/80 border border-slate-800 rounded-xl p-1">
              {(['todos', 'pendentes', 'comprados'] as const).map((st) => (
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
                  {st === 'todos' ? 'Todos' : st === 'pendentes' ? 'Pendentes' : 'Comprados'}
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
                    ? 'bg-orange-600 text-white'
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
                    ? 'bg-orange-600 text-white'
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
                    ? 'bg-orange-600/20 border-orange-500/50 text-orange-300'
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
                placeholder="Filtrar na planilha..."
                className="bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-orange-500 w-full sm:w-52"
              />
            </div>

            {hasAnyActiveFilter && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/40 text-orange-300 text-xs font-semibold px-2.5 py-1.5 rounded-xl transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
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
        <div className="bg-orange-950/35 border border-orange-500/40 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs font-semibold text-orange-200 font-mono tabular-nums">
            <span>
              {selectedItems.length} {selectedItems.length === 1 ? 'linha selecionada' : 'linhas selecionadas'}
            </span>
            {selectedTotalValue > 0 && (
              <span className="text-emerald-300">
                · Subtotal selecionado: R$ {selectedTotalValue.toFixed(2)}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulkSetStatus(true)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer transition whitespace-nowrap"
            >
              Marcar Comprados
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
              Excluir Selecionados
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
                <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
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
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-orange-500"
                    >
                      <option value="default">Padrão</option>
                      <option value="nome">Produto</option>
                      <option value="categoria">Categoria</option>
                      <option value="subcategoria">Subcategoria</option>
                      <option value="qtd">Qtd</option>
                      <option value="preco">Preço Prod.</option>
                      <option value="total">Valor Total</option>
                      <option value="prioridade">Prioridade</option>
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
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Produto</label>
                  <select
                    value={nomeFilter}
                    onChange={(e) => setNomeFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-orange-500"
                  >
                    <option value="todas">Todos</option>
                    {columnFilterOptions.nomeOpts.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Subcategoria</label>
                  <select
                    value={subcatFilter}
                    onChange={(e) => setSubcatFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-orange-500"
                  >
                    <option value="todas">Todas</option>
                    {availableSubcategories.map((sub) => (
                      <option key={sub} value={sub}>{sub}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Prioridade</label>
                  <select
                    value={prioridadeFilter}
                    onChange={(e) => setPrioridadeFilter(e.target.value as 'todas' | 'normal' | 'urgente')}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-orange-500"
                  >
                    <option value="todas">Todas</option>
                    <option value="normal">Normal</option>
                    <option value="urgente">Urgente</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Quantidade</label>
                  <select
                    value={qtdFilter}
                    onChange={(e) => setQtdFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-orange-500"
                  >
                    <option value="todas">Todas</option>
                    {columnFilterOptions.qtdOpts.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Preço Prod.</label>
                  <select
                    value={precoFilter}
                    onChange={(e) => setPrecoFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-orange-500"
                  >
                    <option value="todas">Todos</option>
                    {columnFilterOptions.precoOpts.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Valor Total</label>
                  <select
                    value={totalFilter}
                    onChange={(e) => setTotalFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-orange-500"
                  >
                    <option value="todas">Todos</option>
                    {columnFilterOptions.totalOpts.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400 mb-1">Observações</label>
                  <select
                    value={obsFilter}
                    onChange={(e) => setObsFilter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-orange-500"
                  >
                    <option value="todas">Todas</option>
                    {columnFilterOptions.obsOpts.map((o) => (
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
                placeholder="Novo produto (Enter para incluir)..."
                className="sm:col-span-4 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
              />
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as ShoppingCategory | '')}
                aria-label="Categoria do novo item"
                className="sm:col-span-3 bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
              >
                <option value="">Categoria...</option>
                {SHOPPING_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
              <div className="sm:col-span-3 flex items-center bg-slate-950 border border-slate-800 rounded-xl px-1">
                <button
                  type="button"
                  onClick={() => setNewQtd((prev) => adjustQuantityString(prev, -1))}
                  className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Diminuir quantidade"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <input
                  type="text"
                  value={newQtd}
                  onChange={(e) => setNewQtd(e.target.value)}
                  onKeyDown={handleNewRowKeyDown}
                  placeholder="Qtd"
                  className="min-w-0 flex-1 bg-transparent text-xs font-mono text-center text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setNewQtd((prev) => adjustQuantityString(prev, 1))}
                  className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Aumentar quantidade"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
              <div className="sm:col-span-2 flex gap-1.5">
                <input
                  type="text"
                  inputMode="decimal"
                  value={newPreco}
                  onChange={(e) => setNewPreco(e.target.value)}
                  onKeyDown={handleNewRowKeyDown}
                  placeholder="R$ Preço"
                  className="min-w-0 flex-1 bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs font-mono text-right text-cyan-300 focus:outline-none focus:border-orange-500"
                />
                <button
                  type="button"
                  onClick={handleInlineRowAdd}
                  className="bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold px-3 py-2 rounded-xl cursor-pointer shrink-0"
                >
                  Incluir
                </button>
              </div>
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
                      ? 'bg-orange-600 border-orange-500 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {allFilteredSelected ? <Check className="w-3 h-3" /> : '#'}
                </span>
                <span>{allFilteredSelected ? 'Desmarcar visíveis' : 'Selecionar visíveis'}</span>
              </button>
              <span className="font-mono tabular-nums">
                {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'itens'}
              </span>
            </div>
          )}

          {filteredItems.length === 0 ? (
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl py-10 px-6 text-center">
              <ShoppingCart className="w-9 h-9 text-orange-400/70 mx-auto mb-2" />
              <p className="text-sm font-semibold text-white">
                Nenhum item encontrado nesta lista.
              </p>
              <p className="text-xs text-slate-400 mt-1 mb-4">
                Use a barra rápida acima ou carregue a Lista Padrão.
              </p>
              <button
                type="button"
                onClick={openAddModal}
                className="bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar Item</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredItems.map((item, idx) => (
                <MobileCompraCard
                  key={item.id}
                  index={idx}
                  item={item}
                  isSelected={selectedSet.has(item.id)}
                  onToggleSelect={handleToggleSelectRow}
                  onToggleCompra={onToggleCompra}
                  onUpdateField={handleUpdateField}
                  onEditModal={openEditModal}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}

          {filteredItems.length > 0 && (
            <div className="bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
              <span className="text-slate-300 font-semibold">
                Σ {filteredItems.length} {filteredItems.length === 1 ? 'linha' : 'linhas'} · Pendente: R$ {filteredTotals.pendente.toFixed(2)}
              </span>
              <span className="text-emerald-300 font-bold">
                Total: R$ {filteredTotals.total.toFixed(2)}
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
                        ? 'bg-orange-600 text-white font-bold'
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
                    defaultValue="todos"
                    options={[
                      { value: 'pendentes', label: 'Pendente' },
                      { value: 'comprados', label: 'Comprado' },
                    ]}
                    onChange={(val) =>
                      setStatusFilter(val as 'todos' | 'pendentes' | 'comprados')
                    }
                    onSort={() => handleSort('status')}
                    sortIcon={renderSortIcon('status')}
                    accent="orange"
                  />
                </th>
                <th className="min-w-[210px] px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Produto / Item"
                    value={nomeFilter}
                    defaultValue="todas"
                    options={columnFilterOptions.nomeOpts}
                    onChange={setNomeFilter}
                    onSort={() => handleSort('nome')}
                    sortIcon={renderSortIcon('nome')}
                    accent="orange"
                  />
                </th>
                <th className="w-36 px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Categoria"
                    value={catFilter}
                    defaultValue="todas"
                    options={SHOPPING_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))}
                    onChange={(val) => {
                      setCatFilter(val as 'todas' | ShoppingCategory);
                      setSubcatFilter('todas');
                    }}
                    onSort={() => handleSort('categoria')}
                    sortIcon={renderSortIcon('categoria')}
                    accent="orange"
                  />
                </th>
                <th className="w-48 px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Subcategoria"
                    value={subcatFilter}
                    defaultValue="todas"
                    options={availableSubcategories.map((sub) => ({ value: sub, label: sub }))}
                    onChange={setSubcatFilter}
                    onSort={() => handleSort('subcategoria')}
                    sortIcon={renderSortIcon('subcategoria')}
                    accent="orange"
                  />
                </th>
                <th className="w-40 px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Qtd"
                    value={qtdFilter}
                    defaultValue="todas"
                    options={columnFilterOptions.qtdOpts}
                    onChange={setQtdFilter}
                    onSort={() => handleSort('qtd')}
                    sortIcon={renderSortIcon('qtd')}
                    accent="orange"
                  />
                </th>
                <th className="w-36 px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Preço Prod."
                    value={precoFilter}
                    defaultValue="todas"
                    options={columnFilterOptions.precoOpts}
                    onChange={setPrecoFilter}
                    onSort={() => handleSort('preco')}
                    sortIcon={renderSortIcon('preco')}
                    accent="orange"
                    align="right"
                  />
                </th>
                <th className="w-36 px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Valor Total"
                    value={totalFilter}
                    defaultValue="todas"
                    options={columnFilterOptions.totalOpts}
                    onChange={setTotalFilter}
                    onSort={() => handleSort('total')}
                    sortIcon={renderSortIcon('total')}
                    accent="orange"
                    align="right"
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
                    accent="orange"
                  />
                </th>
                <th className="min-w-[160px] px-2 py-2 border-r border-slate-800">
                  <ColumnFilterHeader
                    label="Observações"
                    value={obsFilter}
                    defaultValue="todas"
                    options={columnFilterOptions.obsOpts}
                    onChange={setObsFilter}
                    onSort={() => handleSort('observacoes')}
                    sortIcon={renderSortIcon('observacoes')}
                    accent="orange"
                  />
                </th>
                <th className="w-18 px-2 py-2.5 text-center font-semibold whitespace-nowrap">
                  Ações
                </th>
              </tr>

              {/* LINHA DE ENTRADA RÁPIDA ESTILO EXCEL */}
              <tr className="bg-slate-950/70 border-b-2 border-slate-700/80">
                <td className="px-2 py-1 text-center font-mono text-xs text-orange-400 font-bold border-r border-slate-800">
                  +
                </td>
                <td className="px-3 py-1 text-[11px] font-semibold text-slate-500 border-r border-slate-800 whitespace-nowrap">
                  Novo item
                </td>
                <td className="p-0 border-r border-slate-800">
                  <input
                    type="text"
                    value={newNome}
                    onChange={(e) => setNewNome(e.target.value)}
                    onKeyDown={handleNewRowKeyDown}
                    placeholder="Digite o produto e aperte Enter..."
                    className="w-full h-9 px-3 bg-transparent text-xs text-white placeholder:text-slate-500 focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500"
                  />
                </td>
                <td className="p-0 border-r border-slate-800">
                  <select
                    value={newCat}
                    onChange={(e) => {
                      const nextCat = e.target.value as ShoppingCategory | '';
                      setNewCat(nextCat);
                    }}
                    onKeyDown={handleNewRowKeyDown}
                    aria-label="Categoria do novo item"
                    className="w-full h-9 px-2 bg-transparent text-xs text-slate-200 focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500 cursor-pointer"
                  >
                    <option value="" className="bg-slate-950 text-slate-500" />
                    {SHOPPING_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id} className="bg-slate-950 text-white">
                        {c.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-0 border-r border-slate-800">
                  <input
                    type="text"
                    list={`subcats-${newCat || 'mercado'}`}
                    value={newSubcat}
                    onChange={(e) => setNewSubcat(e.target.value)}
                    onKeyDown={handleNewRowKeyDown}
                    aria-label="Subcategoria do novo item"
                    className="w-full h-9 px-2.5 bg-transparent text-xs text-orange-200/90 focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500"
                  />
                </td>
                <td className="p-0 border-r border-slate-800">
                  <div className="flex items-center h-9 px-1 gap-0.5">
                    <button
                      type="button"
                      onClick={() => setNewQtd((prev) => adjustQuantityString(prev, -1))}
                      aria-label="Diminuir quantidade do novo item"
                      className="w-6 h-7 shrink-0 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer transition"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="text"
                      value={newQtd}
                      onChange={(e) => setNewQtd(e.target.value)}
                      onKeyDown={handleNewRowKeyDown}
                      aria-label="Quantidade do novo item"
                      className="min-w-0 flex-1 h-9 px-1 bg-transparent text-xs font-mono tabular-nums text-center text-white focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500"
                    />
                    <button
                      type="button"
                      onClick={() => setNewQtd((prev) => adjustQuantityString(prev, 1))}
                      aria-label="Aumentar quantidade do novo item"
                      className="w-6 h-7 shrink-0 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer transition"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </td>
                <td className="p-0 border-r border-slate-800">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={newPreco}
                    onChange={(e) => setNewPreco(e.target.value)}
                    onKeyDown={handleNewRowKeyDown}
                    aria-label="Preço do novo item"
                    className="w-full h-9 px-3 bg-transparent text-xs font-mono tabular-nums text-right text-cyan-300 focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500"
                  />
                </td>
                <td className="px-3 py-1.5 text-right font-mono text-xs tabular-nums text-emerald-300/90 border-r border-slate-800 whitespace-nowrap select-none">
                  {newRowPreviewTotal > 0 ? `R$ ${newRowPreviewTotal.toFixed(2)}` : ''}
                </td>
                <td className="p-0 border-r border-slate-800">
                  <select
                    value={newPrioridade}
                    onChange={(e) =>
                      setNewPrioridade(e.target.value as 'normal' | 'urgente' | '')
                    }
                    onKeyDown={handleNewRowKeyDown}
                    aria-label="Prioridade do novo item"
                    className="w-full h-9 px-2 bg-transparent text-xs text-slate-200 focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500 cursor-pointer"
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
                    aria-label="Observações do novo item"
                    className="w-full h-9 px-3 bg-transparent text-xs text-slate-300 focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-orange-500"
                  />
                </td>
                <td className="px-2 py-1 text-center">
                  <button
                    type="button"
                    onClick={handleInlineRowAdd}
                    className="w-full bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-bold px-2 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap"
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
                    <ShoppingCart className="w-9 h-9 text-orange-400/70 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-white">
                      Nenhum item encontrado nesta planilha.
                    </p>
                    <p className="text-xs text-slate-400 mt-1 mb-4">
                      Digite diretamente na linha superior da tabela ou carregue a lista padrão de
                      Supermercado.
                    </p>
                    <button
                      type="button"
                      onClick={openAddModal}
                      className="bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar Item</span>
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
                    onToggleCompra={onToggleCompra}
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
                    colSpan={6}
                    className="px-3 py-2.5 text-slate-300 border-r border-slate-800 font-mono tabular-nums"
                  >
                    {filteredItems.length} {filteredItems.length === 1 ? 'linha' : 'linhas'} ·
                    Pendente: R$ {filteredTotals.pendente.toFixed(2)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-300 border-r border-slate-800 whitespace-nowrap">
                    R$ {filteredTotals.total.toFixed(2)}
                  </td>
                  <td colSpan={3} className="px-3 py-2.5 text-slate-500 font-normal">
                    Clique em # para selecionar linhas ou em qualquer célula para editar.
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
      )}

      {/* MODAL ADICIONAR / EDITAR ITEM */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5 my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-orange-400" />
                <span>{editingId !== null ? 'Editar Item' : 'Novo Item de Compra'}</span>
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
                  Nome do Produto / Item
                </label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Café, Filtro de Água, Ração..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Categoria
                  </label>
                  <select
                    value={categoria}
                    onChange={(e) => {
                      const nextCat = e.target.value as ShoppingCategory;
                      setCategoria(nextCat);
                      if (!subcategoria.trim()) {
                        setSubcategoria(SUBCATEGORIAS_POR_CATEGORIA[nextCat][0] || '');
                      }
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-orange-500"
                  >
                    {SHOPPING_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Subcategoria
                  </label>
                  <input
                    type="text"
                    list={`subcats-${categoria}`}
                    value={subcategoria}
                    onChange={(e) => setSubcategoria(e.target.value)}
                    placeholder="Ex: Hortifrúti"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Quantidade
                  </label>
                  <input
                    type="text"
                    value={quantidade}
                    onChange={(e) => setQuantidade(e.target.value)}
                    placeholder="Ex: 2 un, 1 kg..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Preço do Produto (R$)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={precoEstimado}
                    onChange={(e) => setPrecoEstimado(e.target.value)}
                    placeholder="Ex: 24.90"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              {modalPreviewTotal > 0 && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Valor Total (Qtd × Preço):</span>
                  <span className="font-mono font-bold text-emerald-300 tabular-nums">
                    R$ {modalPreviewTotal.toFixed(2)}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Prioridade
                  </label>
                  <select
                    value={prioridade}
                    onChange={(e) => setPrioridade(e.target.value as 'normal' | 'urgente')}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-orange-500"
                  >
                    <option value="normal">Normal</option>
                    <option value="urgente">Urgente</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Observações (Opcional)
                  </label>
                  <input
                    type="text"
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    placeholder="Marca / Loja..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-orange-500"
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
                  className="bg-orange-600 hover:bg-orange-500 text-white font-semibold text-xs px-5 py-2.5 rounded-xl cursor-pointer"
                >
                  Salvar Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDITAR LISTA PADRÃO (POR CATEGORIA + AUTO-SAVE) */}
      {padraoModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-4xl max-h-[92dvh] rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col gap-3 sm:gap-4 my-auto">
            <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <ListPlus className="w-5 h-5 text-orange-400" />
                  <span>
                    Editar Lista Padrão ({filteredDraftPadrao.length}
                    {padraoCatFilter !== 'todas'
                      ? ` de ${draftPadrao.length} itens`
                      : ' itens'}
                    )
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Alterações são salvas automaticamente por categoria.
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
                    ? 'bg-orange-600 border-orange-500 text-white'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Todas ({draftPadrao.length})
              </button>
              {SHOPPING_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setPadraoCatFilter(c.id);
                    setPadraoNewCat(c.id);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                    padraoCatFilter === c.id
                      ? 'bg-orange-600 border-orange-500 text-white'
                      : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {c.label} ({padraoCategoryCounts[c.id]})
                </button>
              ))}
            </div>

            {/* Adicionar item na Lista Padrão */}
            <form
              onSubmit={handleAddPadraoItem}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-slate-950/70 border border-slate-800 rounded-xl p-3"
            >
              <input
                type="text"
                value={padraoNewNome}
                onChange={(e) => setPadraoNewNome(e.target.value)}
                placeholder="Novo produto da Lista Padrão..."
                className="sm:col-span-4 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
              />
              <select
                value={padraoNewCat}
                onChange={(e) => {
                  const chosen = e.target.value as ShoppingCategory;
                  setPadraoNewCat(chosen);
                  if (padraoCatFilter !== 'todas') {
                    setPadraoCatFilter(chosen);
                  }
                }}
                className="sm:col-span-2 bg-slate-900 border border-slate-800 rounded-lg px-2 py-2 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
              >
                {SHOPPING_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                list={`subcats-${padraoNewCat}`}
                value={padraoNewSubcat}
                onChange={(e) => setPadraoNewSubcat(e.target.value)}
                placeholder="Subcategoria"
                className="sm:col-span-3 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-orange-200 focus:outline-none focus:border-orange-500"
              />
              <input
                type="text"
                value={padraoNewObs}
                onChange={(e) => setPadraoNewObs(e.target.value)}
                placeholder="Observação"
                className="sm:col-span-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-orange-500"
              />
              <button
                type="submit"
                className="sm:col-span-1 bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold px-3 py-2 rounded-lg cursor-pointer whitespace-nowrap"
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
                    <th className="px-3 py-2">Produto</th>
                    <th className="px-2 py-2 w-36">Categoria</th>
                    <th className="px-2 py-2 w-44">Subcategoria</th>
                    <th className="px-2 py-2 w-40">Observações</th>
                    <th className="px-2 py-2 w-12 text-center">Rem.</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDraftPadrao.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 px-4 text-center text-slate-400">
                        Nenhum item salvo nesta categoria. Adicione acima ou copie da planilha atual.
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
                              const nextCat = e.target.value as ShoppingCategory;
                              const nextList = draftPadrao.map((row) =>
                                row.id === pItem.id ? { ...row, categoria: nextCat } : row
                              );
                              commitDraftPadrao(nextList);
                            }}
                            className="w-full h-8 px-2 bg-transparent text-slate-200 focus:bg-slate-900 focus:outline-none cursor-pointer"
                          >
                            {SHOPPING_CATEGORIES.map((c) => (
                              <option key={c.id} value={c.id} className="bg-slate-950">
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-0 border-l border-slate-800/70">
                          <input
                            type="text"
                            list={`subcats-${pItem.categoria}`}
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
                            className="w-full h-8 px-2.5 bg-transparent text-orange-200/90 focus:bg-slate-900 focus:outline-none"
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
                        SHOPPING_CATEGORIES.find((c) => c.id === padraoCatFilter)?.label ||
                        padraoCatFilter
                      } da Planilha`}
                </button>
                {(padraoCatFilter === 'todas' || padraoCatFilter === 'mercado') && (
                  <button
                    type="button"
                    onClick={handleRestoreSupermercadoPadrao}
                    className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold px-3 py-2 rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    Restaurar Supermercado (55)
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    commitDraftPadrao(draftPadrao);
                    const normalized = normalizeListaPadrao(draftPadrao);
                    setPadraoModalOpen(false);
                    restoreByCategoryToSheet(padraoCatFilter, normalized);
                  }}
                  className="bg-orange-600 hover:bg-orange-500 text-white font-semibold text-xs px-4 py-2 rounded-xl cursor-pointer whitespace-nowrap"
                >
                  {padraoCatFilter === 'todas'
                    ? 'Restaurar Lista na Planilha'
                    : `Restaurar ${
                        SHOPPING_CATEGORIES.find((c) => c.id === padraoCatFilter)?.label ||
                        padraoCatFilter
                      } na Planilha`}
                </button>
                <button
                  type="button"
                  onClick={closePadraoModal}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs px-4 py-2 rounded-xl cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
