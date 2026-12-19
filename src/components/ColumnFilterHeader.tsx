import React from 'react';
import { Filter, X } from 'lucide-react';

export interface ColumnFilterOption {
  value: string;
  label: string;
}

interface ColumnFilterHeaderProps {
  label: string;
  value: string;
  defaultValue: string;
  options: ColumnFilterOption[];
  onChange: (value: string) => void;
  sortIcon?: React.ReactNode;
  onSort?: () => void;
  accent?: 'orange' | 'cyan';
  align?: 'left' | 'right';
}

export const ColumnFilterHeader: React.FC<ColumnFilterHeaderProps> = ({
  label,
  value,
  defaultValue,
  options,
  onChange,
  sortIcon,
  onSort,
  accent = 'cyan',
  align = 'left',
}) => {
  const isActive = value !== defaultValue;
  const activeOptionLabel = options.find((opt) => opt.value === value)?.label;

  const filterColor = isActive
    ? accent === 'orange'
      ? 'text-orange-400'
      : 'text-cyan-400'
    : 'text-slate-500';

  const selectTextColor = isActive
    ? accent === 'orange'
      ? 'text-orange-300'
      : 'text-cyan-300'
    : 'text-slate-400 hover:text-white';

  const clearBtnColor =
    accent === 'orange' ? 'text-orange-300 hover:text-white' : 'text-cyan-300 hover:text-white';

  return (
    <div className="flex items-center justify-between gap-1">
      <div
        className={`flex items-center gap-1 min-w-0 flex-1 ${
          align === 'right' ? 'justify-end' : ''
        }`}
      >
        <Filter className={`w-3 h-3 shrink-0 ${filterColor}`} />
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`Filtrar por ${label}`}
          title={
            isActive
              ? `Filtro (${label}): ${activeOptionLabel || value}`
              : `Filtrar por ${label}`
          }
          className={`min-w-0 flex-1 bg-transparent text-[11px] uppercase tracking-wider font-semibold cursor-pointer focus:outline-none truncate ${selectTextColor}`}
        >
          <option value={defaultValue} className="bg-slate-950 text-slate-200 normal-case">
            {label}
          </option>
          {options.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              className="bg-slate-950 text-white normal-case"
            >
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      {isActive && (
        <button
          type="button"
          onClick={() => onChange(defaultValue)}
          title={`Limpar filtro de ${label}`}
          aria-label={`Limpar filtro de ${label}`}
          className={`p-0.5 cursor-pointer shrink-0 ${clearBtnColor}`}
        >
          <X className="w-3 h-3" />
        </button>
      )}
      {onSort && sortIcon && (
        <button
          type="button"
          onClick={onSort}
          title={`Ordenar por ${label}`}
          aria-label={`Ordenar por ${label}`}
          className="p-0.5 hover:text-white cursor-pointer shrink-0"
        >
          {sortIcon}
        </button>
      )}
    </div>
  );
};
