import React, { useMemo, useState } from 'react';
import { StickyNote, Plus, Pin, PinOff, Trash2, Pencil, Check, X } from 'lucide-react';
import type { AdminUser, HouseNote, HouseNoteColor } from '../types';

interface HomeNotesWidgetProps {
  notes: HouseNote[];
  currentAdmin: AdminUser | null;
  onSaveNotes: (next: HouseNote[]) => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

const COLOR_STYLES: Record<
  HouseNoteColor,
  { card: string; dot: string; badge: string; label: string }
> = {
  amber: {
    card: 'bg-amber-500/10 border-amber-500/25',
    dot: 'bg-amber-400',
    badge: 'text-amber-300',
    label: 'Âmbar',
  },
  blue: {
    card: 'bg-blue-500/10 border-blue-500/25',
    dot: 'bg-blue-400',
    badge: 'text-blue-300',
    label: 'Azul',
  },
  emerald: {
    card: 'bg-emerald-500/10 border-emerald-500/25',
    dot: 'bg-emerald-400',
    badge: 'text-emerald-300',
    label: 'Verde',
  },
  rose: {
    card: 'bg-rose-500/10 border-rose-500/25',
    dot: 'bg-rose-400',
    badge: 'text-rose-300',
    label: 'Rosa',
  },
  purple: {
    card: 'bg-purple-500/10 border-purple-500/25',
    dot: 'bg-purple-400',
    badge: 'text-purple-300',
    label: 'Roxo',
  },
};

export const HomeNotesWidget: React.FC<HomeNotesWidgetProps> = ({
  notes,
  currentAdmin,
  onSaveNotes,
  onNotify,
}) => {
  const [texto, setTexto] = useState('');
  const [cor, setCor] = useState<HouseNoteColor>('amber');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');

  const sortedNotes = useMemo(() => {
    return [...notes].sort((a, b) => {
      if (a.fixado !== b.fixado) return a.fixado ? -1 : 1;
      return b.id - a.id;
    });
  }, [notes]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = texto.trim();
    if (!clean) return;
    const novo: HouseNote = {
      id: Date.now(),
      texto: clean,
      autor: currentAdmin?.nome || currentAdmin?.login || 'Casa',
      cor,
      fixado: false,
      criadoEm: new Date().toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    onSaveNotes([novo, ...notes]);
    setTexto('');
    onNotify('Recado adicionado ao quadro!', 'success');
  };

  const handleTogglePin = (id: number) => {
    onSaveNotes(notes.map((n) => (n.id === id ? { ...n, fixado: !n.fixado } : n)));
  };

  const handleDelete = (id: number) => {
    onSaveNotes(notes.filter((n) => n.id !== id));
  };

  const handleSaveEdit = (id: number) => {
    const clean = editText.trim();
    if (!clean) return;
    onSaveNotes(notes.map((n) => (n.id === id ? { ...n, texto: clean } : n)));
    setEditingId(null);
    setEditText('');
    onNotify('Recado atualizado!', 'success');
  };

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
            <StickyNote className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Quadro de Recados da Casa</h3>
            <p className="text-xs text-slate-400">
              Bilhetes rápidos visíveis para todos os moradores
            </p>
          </div>
        </div>
        <span className="text-xs font-mono font-semibold text-slate-400">
          {notes.length}
        </span>
      </div>

      <form onSubmit={handleAdd} className="space-y-2.5">
        <div className="flex gap-2">
          <input
            type="text"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={220}
            placeholder='Ex: "Gás acaba semana que vem", "Técnico vem às 14h"...'
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Colar</span>
          </button>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-500">Cor:</span>
          {(Object.keys(COLOR_STYLES) as HouseNoteColor[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCor(c)}
              aria-label={`Cor ${COLOR_STYLES[c].label}`}
              className={`w-4 h-4 rounded-full cursor-pointer transition ${COLOR_STYLES[c].dot} ${
                cor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900 scale-110' : 'opacity-60 hover:opacity-100'
              }`}
            />
          ))}
        </div>
      </form>

      {sortedNotes.length === 0 ? (
        <div className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-5 text-center text-xs text-slate-500">
          Nenhum recado no momento. Deixe um bilhete rápido acima para a casa.
        </div>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
          {sortedNotes.map((note) => {
            const style = COLOR_STYLES[note.cor] || COLOR_STYLES.amber;
            const isEditing = editingId === note.id;
            return (
              <div
                key={note.id}
                className={`border rounded-xl p-3 space-y-1.5 transition ${style.card}`}
              >
                {isEditing ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      maxLength={220}
                      autoFocus
                      className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(note.id)}
                      className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                      aria-label="Salvar recado"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                      aria-label="Cancelar edição"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-white leading-snug break-words">
                    {note.fixado && (
                      <Pin className={`w-3.5 h-3.5 inline mr-1.5 -mt-0.5 ${style.badge}`} />
                    )}
                    {note.texto}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span className="truncate">
                    {note.autor ? `${note.autor} · ` : ''}
                    {note.criadoEm}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePin(note.id)}
                      className={`p-1 rounded hover:bg-slate-900/60 cursor-pointer ${
                        note.fixado ? style.badge : 'text-slate-400 hover:text-white'
                      }`}
                      title={note.fixado ? 'Desafixar' : 'Fixar no topo'}
                    >
                      {note.fixado ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(note.id);
                        setEditText(note.texto);
                      }}
                      className="p-1 rounded text-slate-400 hover:text-amber-300 hover:bg-slate-900/60 cursor-pointer"
                      title="Editar"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(note.id)}
                      className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-900/60 cursor-pointer"
                      title="Mover para Lixeira"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
