import React, { useEffect, useState } from 'react';
import {
  Film,
  Tv,
  Video,
  ArrowLeft,
  Plus,
  Trash2,
  RefreshCw,
  Pencil,
  X,
  Star,
  FileSpreadsheet,
  Search,
  Play,
  CheckCheck,
  RotateCcw,
  ExternalLink,
} from 'lucide-react';
import type { Episode, MediaCategory, MediaItem, MediaType, TvSubPage } from '../types';
import {
  getMediaSourceLabel,
  mergeEpisodesPreservingProgress,
  refreshMediaItemFromCatalog,
  type FetchedMediaData,
} from '../services/mediaApi';
import { MediaSearchModal } from './MediaSearchModal';

export interface TvNavigationTarget {
  category: MediaCategory;
  itemId?: number;
  nonce: number;
}

interface TvTabProps {
  mediaList: MediaItem[];
  navigationTarget?: TvNavigationTarget | null;
  onSaveMediaList: (nextList: MediaItem[]) => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

const PosterImage: React.FC<{
  src?: string;
  alt: string;
  className?: string;
  tipo: MediaType;
}> = ({ src, alt, className = '', tipo }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    const Icon = tipo === 'Filme' ? Film : tipo === 'Série' ? Tv : Video;
    return (
      <div
        className={`w-full h-full min-h-[220px] bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <Icon className="w-10 h-10 text-slate-500 mb-2" />
        <span className="text-xs font-medium text-slate-400 line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
};

export const TvTab: React.FC<TvTabProps> = ({
  mediaList,
  navigationTarget,
  onSaveMediaList,
  onNotify,
}) => {
  const [subPage, setSubPage] = useState<TvSubPage>(() =>
    navigationTarget ? navigationTarget.category : 'main'
  );
  const [activeCategory, setActiveCategory] = useState<MediaCategory>(() =>
    navigationTarget ? navigationTarget.category : 'filmes'
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'assistindo' | 'pendentes' | 'concluidos'>('todos');
  const [genreFilter, setGenreFilter] = useState<string>('todos');
  const [sortBy, setSortBy] = useState<'recentes' | 'nota_ext' | 'minha_nota' | 'ano' | 'nome'>('recentes');
  const [openItemId, setOpenItemId] = useState<number | null>(null);
  const [highlightedItemId, setHighlightedItemId] = useState<number | null>(
    () => navigationTarget?.itemId ?? null
  );
  const [selectedTemp, setSelectedTemp] = useState<string>('1');
  const [selectedRating, setSelectedRating] = useState<number>(5);

  useEffect(() => {
    if (!navigationTarget) return;
    setSearchTerm('');
    setActiveCategory(navigationTarget.category);
    setSubPage(navigationTarget.category);
    setHighlightedItemId(navigationTarget.itemId ?? null);

    if (navigationTarget.itemId) {
      const targetId = navigationTarget.itemId;
      const t = setTimeout(() => {
        const el = document.querySelector(`[data-media-id="${targetId}"]`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 80);
      return () => clearTimeout(t);
    }
  }, [navigationTarget]);

  // Search picker modal state (add or replace match)
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [searchModalMode, setSearchModalMode] = useState<'add' | 'replace'>('add');
  const [searchModalType, setSearchModalType] = useState<MediaType>('Filme');
  const [searchModalInitialQuery, setSearchModalInitialQuery] = useState('');

  // Reload info state
  const [isReloading, setIsReloading] = useState(false);

  // Edit modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editNome, setEditNome] = useState('');
  const [editTipo, setEditTipo] = useState<MediaType>('Filme');
  const [editGenero, setEditGenero] = useState('');
  const [editLancamento, setEditLancamento] = useState('');
  const [editTermino, setEditTermino] = useState('');
  const [editTemporadas, setEditTemporadas] = useState(1);
  const [editPoster, setEditPoster] = useState('');
  const [bulkTextarea, setBulkTextarea] = useState('');
  const [tempEdicaoMap, setTempEdicaoMap] = useState<Record<string, Episode[]>>({});

  const openCategory = (cat: MediaCategory) => {
    setSearchTerm('');
    setStatusFilter('todos');
    setGenreFilter('todos');
    setActiveCategory(cat);
    setSubPage(cat);
  };

  const openAddModal = (defaultType: MediaType) => {
    setSearchModalMode('add');
    setSearchModalType(defaultType);
    setSearchModalInitialQuery('');
    setIsSearchModalOpen(true);
  };

  const openReplaceModal = (item: MediaItem) => {
    setSearchModalMode('replace');
    setSearchModalType(item.tipo);
    setSearchModalInitialQuery(item.nome);
    setIsSearchModalOpen(true);
  };

  const handleSelectFetchedMedia = (data: FetchedMediaData) => {
    if (searchModalMode === 'replace' && openItem) {
      const mergedTemps = mergeEpisodesPreservingProgress(
        openItem.temporadasDados,
        data.temporadasDados
      );
      const updated = mediaList.map((m) =>
        m.id === openItem.id
          ? {
              ...m,
              nome: data.nome,
              tipo: data.tipo,
              genero: data.genero,
              resumo: data.resumo,
              lancamento: data.lancamento || m.lancamento,
              termino: data.termino || m.termino,
              poster: data.poster || m.poster,
              banner: data.banner || m.banner,
              tituloOriginal: data.tituloOriginal,
              notaExterna: data.notaExterna,
              duracao: data.duracao,
              diretor: data.diretor,
              elenco: data.elenco,
              source: data.source,
              externalId: data.externalId,
              ondeAssistir: data.ondeAssistir,
              trailerUrl: data.trailerUrl,
              temporadasDados: mergedTemps,
              temporadas: Object.keys(mergedTemps).length || 1,
            }
          : m
      );
      onSaveMediaList(updated);
      // Sincroniza também se o modal de edição estiver aberto
      if (isEditModalOpen) {
        setEditNome(data.nome);
        setEditTipo(data.tipo);
        setEditGenero(data.genero);
        setEditLancamento(data.lancamento || editLancamento);
        setEditTermino(data.termino || editTermino);
        setEditPoster(data.poster || editPoster);
        setEditTemporadas(Object.keys(mergedTemps).length || 1);
        setTempEdicaoMap(JSON.parse(JSON.stringify(mergedTemps)));
      }
      setIsSearchModalOpen(false);
      onNotify(`"${data.nome}" atualizado via ${getMediaSourceLabel(data.source)}!`, 'success');
      return;
    }

    const newItem: MediaItem = {
      id: Date.now(),
      nome: data.nome,
      tipo: data.tipo,
      genero: data.genero,
      resumo: data.resumo,
      lancamento: data.lancamento,
      termino: data.termino,
      temporadas: data.temporadas,
      poster: data.poster,
      banner: data.banner,
      tituloOriginal: data.tituloOriginal,
      notaExterna: data.notaExterna,
      duracao: data.duracao,
      diretor: data.diretor,
      elenco: data.elenco,
      ondeAssistir: data.ondeAssistir,
      trailerUrl: data.trailerUrl,
      adicionadoEm: new Date().toISOString(),
      source: data.source,
      externalId: data.externalId,
      temporadasDados: data.temporadasDados,
      avaliacao: 0,
    };

    onSaveMediaList([...mediaList, newItem]);
    setIsSearchModalOpen(false);
    const targetCat: MediaCategory =
      data.tipo === 'Filme' ? 'filmes' : data.tipo === 'Série' ? 'series' : 'animes';
    openCategory(targetCat);
    onNotify(`${data.tipo} "${data.nome}" adicionado com sucesso!`, 'success');
  };

  const handleManualAdd = (nomeTrim: string, tipo: MediaType) => {
    if (!nomeTrim) return;
    const newItem: MediaItem = {
      id: Date.now(),
      nome: nomeTrim,
      tipo,
      genero: tipo,
      resumo: `Adicionado manualmente.`,
      lancamento: '',
      termino: tipo === 'Filme' ? 'Filme' : 'Em andamento',
      temporadas: 1,
      poster: '',
      source: 'manual',
      temporadasDados: {
        '1': [
          {
            nome: tipo === 'Filme' ? 'Filme Completo' : 'Episódio 1',
            assistido: false,
            dataCheck: '',
          },
        ],
      },
      avaliacao: 0,
    };
    onSaveMediaList([...mediaList, newItem]);
    setIsSearchModalOpen(false);
    const targetCat: MediaCategory =
      tipo === 'Filme' ? 'filmes' : tipo === 'Série' ? 'series' : 'animes';
    openCategory(targetCat);
    onNotify(`${tipo} "${nomeTrim}" adicionado manualmente.`, 'info');
  };

  const openDetails = (item: MediaItem) => {
    const tempsDisponiveis = Object.keys(item.temporadasDados || {}).sort(
      (a, b) => Number(a) - Number(b)
    );
    setOpenItemId(item.id);
    setSelectedTemp(tempsDisponiveis.length > 0 ? tempsDisponiveis[0] : '1');
    setSelectedRating(item.avaliacao || 5);
    setSubPage('detalhes');
  };

  const openItem = mediaList.find((m) => m.id === openItemId) || null;

  const toggleEpisodio = (itemId: number, tempNum: string, epIndex: number) => {
    const updated = mediaList.map((m) => {
      if (m.id !== itemId) return m;
      const copyTemps = { ...m.temporadasDados };
      const list = [...(copyTemps[tempNum] || [])];
      const ep = list[epIndex];
      if (!ep) return m;
      const nextAssistido = !ep.assistido;
      const now = new Date();
      list[epIndex] = {
        ...ep,
        assistido: nextAssistido,
        dataCheck: nextAssistido
          ? `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            })}`
          : '',
      };
      copyTemps[tempNum] = list;
      return { ...m, temporadasDados: copyTemps };
    });
    onSaveMediaList(updated);
  };

  const handleSaveRating = (id: number) => {
    const updated = mediaList.map((m) =>
      m.id === id ? { ...m, avaliacao: selectedRating } : m
    );
    onSaveMediaList(updated);
    onNotify('Avaliação salva com sucesso!', 'success');
  };

  const handleDeleteItem = (id: number) => {
    const updated = mediaList.filter((m) => m.id !== id);
    onSaveMediaList(updated);
    onNotify('Título removido com sucesso.', 'info');
  };

  const handleReloadInfo = async () => {
    if (!openItem || isReloading) return;
    setIsReloading(true);
    try {
      const dados = await refreshMediaItemFromCatalog(openItem);
      if (!dados) {
        onNotify(
          'Nenhuma correspondência encontrada. Use "Trocar Título" para pesquisar manualmente.',
          'info'
        );
        return;
      }

      const mergedTemps = mergeEpisodesPreservingProgress(
        openItem.temporadasDados,
        dados.temporadasDados
      );

      const updated = mediaList.map((m) =>
        m.id === openItem.id
          ? {
              ...m,
              genero: dados.genero || m.genero,
              resumo: dados.resumo || m.resumo,
              lancamento: dados.lancamento || m.lancamento,
              termino: dados.termino || m.termino,
              poster: dados.poster || m.poster,
              banner: dados.banner || m.banner,
              tituloOriginal: dados.tituloOriginal || m.tituloOriginal,
              notaExterna: dados.notaExterna ?? m.notaExterna,
              duracao: dados.duracao || m.duracao,
              diretor: dados.diretor || m.diretor,
              elenco: dados.elenco || m.elenco,
              source: dados.source,
              externalId: dados.externalId,
              ondeAssistir: dados.ondeAssistir || m.ondeAssistir,
              trailerUrl: dados.trailerUrl || m.trailerUrl,
              temporadasDados: mergedTemps,
              temporadas: Object.keys(mergedTemps).length || 1,
            }
          : m
      );
      onSaveMediaList(updated);
      onNotify(
        `Atualizado via ${getMediaSourceLabel(dados.source)} (progresso mantido)!`,
        'success'
      );
    } catch (e) {
      console.error('Erro ao recarregar:', e);
      onNotify('Não foi possível atualizar as informações do catálogo.', 'error');
    } finally {
      setIsReloading(false);
    }
  };

  const openEditModal = () => {
    if (!openItem) return;
    setEditNome(openItem.nome);
    setEditTipo(openItem.tipo);
    setEditGenero(openItem.genero || '');
    setEditLancamento(openItem.lancamento || '');
    setEditTermino(openItem.termino || '');
    setEditTemporadas(openItem.temporadas || 1);
    setEditPoster(openItem.poster || '');
    setBulkTextarea('');
    setTempEdicaoMap(JSON.parse(JSON.stringify(openItem.temporadasDados || {})));
    setIsEditModalOpen(true);
  };

  const handleBulkPaste = () => {
    if (!bulkTextarea.trim()) {
      onNotify('Cole o conteúdo copiado da planilha no campo de texto primeiro.', 'info');
      return;
    }

    const nextMap: Record<string, Episode[]> = JSON.parse(JSON.stringify(tempEdicaoMap));
    const linhas = bulkTextarea.split('\n');
    let adicionados = 0;

    for (const linha of linhas) {
      if (!linha.trim()) continue;
      const colunas = linha
        .split('\t')
        .map((c) => c.trim())
        .filter((c) => c !== '');

      let temp = '1';
      let numEp = '1';
      let nomeEp = '';

      if (colunas.length >= 3) {
        temp = colunas[0].replace(/\D/g, '') || '1';
        numEp = colunas[1].replace(/\D/g, '') || '1';
        nomeEp = colunas.slice(2).join(' ');
      } else if (colunas.length === 2) {
        numEp = colunas[0].replace(/\D/g, '') || '1';
        nomeEp = colunas[1];
      } else if (colunas.length === 1) {
        nomeEp = colunas[0];
      }

      if (nomeEp) {
        if (!nextMap[temp]) nextMap[temp] = [];
        nextMap[temp].push({
          nome: `Episódio ${numEp}: ${nomeEp}`,
          assistido: false,
          dataCheck: '',
        });
        adicionados++;
      }
    }

    if (adicionados > 0) {
      setTempEdicaoMap(nextMap);
      setBulkTextarea('');
      onNotify(`${adicionados} episódios adicionados! Clique em "Salvar Alterações".`, 'success');
    } else {
      onNotify('Não foi possível detetar dados válidos nas linhas coladas.', 'error');
    }
  };

  const handleRemoveEpManual = (temp: string, idx: number) => {
    const nextMap: Record<string, Episode[]> = JSON.parse(JSON.stringify(tempEdicaoMap));
    if (nextMap[temp]) {
      nextMap[temp].splice(idx, 1);
      if (nextMap[temp].length === 0) delete nextMap[temp];
      setTempEdicaoMap(nextMap);
    }
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!openItem) return;

    const updated = mediaList.map((m) =>
      m.id === openItem.id
        ? {
            ...m,
            nome: editNome.trim(),
            tipo: editTipo,
            genero: editGenero.trim(),
            lancamento: editLancamento,
            termino: editTermino.trim(),
            temporadas: Number(editTemporadas) || 1,
            poster: editPoster.trim(),
            temporadasDados: tempEdicaoMap,
          }
        : m
    );
    onSaveMediaList(updated);
    setIsEditModalOpen(false);
    onNotify('Alterações salvas com sucesso!', 'success');
  };

  const getItemProgress = (item: MediaItem): {
    total: number;
    watched: number;
    percent: number;
    status: 'assistindo' | 'pendentes' | 'concluidos';
    nextEp: { temp: string; epIndex: number; nome: string } | null;
  } => {
    const keys = Object.keys(item.temporadasDados || {}).sort((a, b) => Number(a) - Number(b));
    let total = 0;
    let watched = 0;
    let nextEp: { temp: string; epIndex: number; nome: string } | null = null;
    for (const t of keys) {
      const eps = item.temporadasDados[t] || [];
      for (let idx = 0; idx < eps.length; idx++) {
        const ep = eps[idx];
        total++;
        if (ep.assistido) {
          watched++;
        } else if (!nextEp) {
          nextEp = { temp: t, epIndex: idx, nome: ep.nome };
        }
      }
    }
    const percent = total > 0 ? Math.round((watched / total) * 100) : 0;
    const status: 'assistindo' | 'pendentes' | 'concluidos' =
      total > 0 && watched === total
        ? 'concluidos'
        : watched > 0
          ? 'assistindo'
          : 'pendentes';
    return { total, watched, percent, status, nextEp };
  };

  const isItemDone = (item: MediaItem) => getItemProgress(item).status === 'concluidos';

  const setSeasonWatchedAll = (itemId: number, tempNum: string, watched: boolean) => {
    const now = new Date();
    const stamp = watched
      ? `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
        })}`
      : '';
    const updated = mediaList.map((m) => {
      if (m.id !== itemId) return m;
      const copyTemps = { ...m.temporadasDados };
      const list = (copyTemps[tempNum] || []).map((ep) => ({
        ...ep,
        assistido: watched,
        dataCheck: watched ? (ep.assistido && ep.dataCheck ? ep.dataCheck : stamp) : '',
      }));
      copyTemps[tempNum] = list;
      return { ...m, temporadasDados: copyTemps };
    });
    onSaveMediaList(updated);
    onNotify(
      watched
        ? `Temporada ${tempNum} marcada como assistida!`
        : `Temporada ${tempNum} desmarcada.`,
      watched ? 'success' : 'info'
    );
  };

  const renderCatalogSubpage = (cat: MediaCategory) => {
    const config =
      cat === 'filmes'
        ? {
            title: 'Filmes',
            tipo: 'Filme' as MediaType,
            btnLabel: 'Adicionar Filme',
            placeholder: 'Pesquisar filme...',
            accentText: 'text-cyan-400',
            accentBorder: 'hover:border-cyan-500/50',
            accentFocus: 'focus:border-cyan-500',
            btnBg: 'bg-cyan-600 hover:bg-cyan-500 shadow-cyan-600/20',
            icon: <Film className="w-10 h-10 text-cyan-400 mb-3" />,
          }
        : cat === 'series'
          ? {
              title: 'Séries',
              tipo: 'Série' as MediaType,
              btnLabel: 'Adicionar Série',
              placeholder: 'Pesquisar série...',
              accentText: 'text-indigo-400',
              accentBorder: 'hover:border-indigo-500/50',
              accentFocus: 'focus:border-indigo-500',
              btnBg: 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/20',
              icon: <Tv className="w-10 h-10 text-indigo-400 mb-3" />,
            }
          : {
              title: 'Animes',
              tipo: 'Anime' as MediaType,
              btnLabel: 'Adicionar Anime',
              placeholder: 'Pesquisar anime...',
              accentText: 'text-pink-400',
              accentBorder: 'hover:border-pink-500/50',
              accentFocus: 'focus:border-pink-500',
              btnBg: 'bg-pink-600 hover:bg-pink-500 shadow-pink-600/20',
              icon: <Video className="w-10 h-10 text-pink-400 mb-3" />,
            };

    const term = searchTerm.toLowerCase().trim();
    const categoryItems = mediaList.filter((item) => item.tipo === config.tipo);
    const availableGenres = Array.from(
      new Set(
        categoryItems
          .flatMap((item) => (item.genero || '').split('/'))
          .map((g) => g.trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b, 'pt-BR'));

    const filteredItems = categoryItems
      .filter((item) => {
        const matchTerm =
          !term ||
          item.nome.toLowerCase().includes(term) ||
          (item.tituloOriginal && item.tituloOriginal.toLowerCase().includes(term)) ||
          (item.genero && item.genero.toLowerCase().includes(term));
        if (!matchTerm) return false;

        if (statusFilter !== 'todos' && getItemProgress(item).status !== statusFilter) {
          return false;
        }
        if (genreFilter !== 'todos') {
          const itemGenres = (item.genero || '')
            .split('/')
            .map((g) => g.trim().toLowerCase());
          if (!itemGenres.includes(genreFilter.toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'nota_ext') return (b.notaExterna || 0) - (a.notaExterna || 0);
        if (sortBy === 'minha_nota') return (b.avaliacao || 0) - (a.avaliacao || 0);
        if (sortBy === 'ano') {
          const yA = parseInt((a.lancamento || '0').slice(0, 4), 10) || 0;
          const yB = parseInt((b.lancamento || '0').slice(0, 4), 10) || 0;
          return yB - yA;
        }
        if (sortBy === 'nome') return a.nome.localeCompare(b.nome, 'pt-BR');
        return b.id - a.id;
      });

    const statusOptions: Array<{ id: typeof statusFilter; label: string }> = [
      { id: 'todos', label: 'Todos' },
      { id: 'assistindo', label: 'Assistindo' },
      { id: 'pendentes', label: 'Pendentes' },
      { id: 'concluidos', label: 'Concluídos' },
    ];

    return (
      <section className="space-y-5 sm:space-y-6">
        <header className="bg-slate-900/60 border border-slate-800/60 p-4 sm:p-6 rounded-2xl backdrop-blur-md shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 w-full md:w-auto min-w-0">
            <button
              type="button"
              onClick={() => setSubPage('main')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-3.5 sm:px-4 py-2 rounded-xl border border-slate-700 transition flex items-center space-x-2 cursor-pointer whitespace-nowrap text-xs sm:text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar</span>
            </button>
            <div className="min-w-0">
              <span className={`text-[11px] sm:text-xs uppercase tracking-widest font-bold ${config.accentText}`}>
                Catálogo
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1 truncate">{config.title}</h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto md:justify-end">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={config.placeholder}
              className={`bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-xs text-white focus:outline-none ${config.accentFocus} flex-1 sm:flex-initial w-full sm:w-52 md:w-64`}
            />
            <button
              type="button"
              onClick={() => openAddModal(config.tipo)}
              className={`${config.btnBg} text-white text-xs sm:text-sm font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl transition shadow-lg flex items-center space-x-2 cursor-pointer whitespace-nowrap shrink-0`}
            >
              <Plus className="w-4 h-4" />
              <span>{config.btnLabel}</span>
            </button>
          </div>
        </header>

        {/* Barra de filtros e ordenação */}
        {categoryItems.length > 0 && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-900/50 border border-slate-800/70 rounded-2xl p-3">
            <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800 overflow-x-auto">
              {statusOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap shrink-0 ${
                    statusFilter === opt.id
                      ? 'bg-slate-800 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {availableGenres.length > 0 && (
                <select
                  value={genreFilter}
                  onChange={(e) => setGenreFilter(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-slate-600 cursor-pointer flex-1 sm:flex-initial"
                >
                  <option value="todos">Todos os gêneros</option>
                  {availableGenres.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-slate-600 cursor-pointer flex-1 sm:flex-initial"
              >
                <option value="recentes">Ordenar: Recentes</option>
                <option value="nota_ext">Ordenar: Nota externa</option>
                <option value="minha_nota">Ordenar: Minha nota</option>
                <option value="ano">Ordenar: Ano</option>
                <option value="nome">Ordenar: A → Z</option>
              </select>

              <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap px-1">
                {filteredItems.length} de {categoryItems.length}
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {filteredItems.length === 0 ? (
            <div className="col-span-full bg-slate-900/60 border border-slate-800 p-8 rounded-2xl text-center text-slate-400 flex flex-col items-center">
              {config.icon}
              <p className="text-lg font-medium text-white">
                Nenhum {config.tipo.toLowerCase()} encontrado.
              </p>
              <button
                type="button"
                onClick={() => openAddModal(config.tipo)}
                className={`mt-4 ${config.btnBg} text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer`}
              >
                <Search className="w-4 h-4" />
                <span>Pesquisar no Catálogo</span>
              </button>
            </div>
          ) : (
            filteredItems.map((item) => {
              const progress = getItemProgress(item);
              const totalTemps = Object.keys(item.temporadasDados || {}).length;
              const metaLine = [
                item.lancamento ? item.lancamento.slice(0, 4) : undefined,
                item.tipo !== 'Filme' ? `${totalTemps} Temp.` : item.duracao,
                item.notaExterna ? `Nota ${item.notaExterna.toFixed(1)}` : undefined,
              ].filter(Boolean);
              const statusLabel =
                progress.status === 'concluidos'
                  ? 'Concluído'
                  : progress.status === 'assistindo'
                    ? 'Assistindo'
                    : 'Pendente';
              const statusColor =
                progress.status === 'concluidos'
                  ? 'text-emerald-300'
                  : progress.status === 'assistindo'
                    ? 'text-sky-300'
                    : 'text-amber-300';

              return (
                <div
                  key={item.id}
                  data-media-id={item.id}
                  onClick={() => {
                    setHighlightedItemId(null);
                    openDetails(item);
                  }}
                  className={`group cursor-pointer bg-slate-900/90 border ${
                    highlightedItemId === item.id
                      ? 'border-blue-500 ring-2 ring-blue-500/40'
                      : `border-slate-800 ${config.accentBorder}`
                  } rounded-2xl overflow-hidden transition-all shadow-xl flex flex-col justify-between hover:-translate-y-0.5`}
                >
                  <div className="aspect-[2/3] w-full overflow-hidden relative bg-slate-950 flex items-center justify-center">
                    <PosterImage
                      src={item.poster}
                      alt={item.nome}
                      tipo={item.tipo}
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent pointer-events-none" />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-semibold">
                      <span className={statusColor}>{statusLabel}</span>
                      {item.notaExterna && (
                        <span className="text-amber-300 tabular-nums flex items-center gap-1">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {item.notaExterna.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="p-4 space-y-2.5 flex-1 flex flex-col">
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-white line-clamp-1">
                        {item.nome}
                      </h3>
                      <p className={`text-xs font-medium line-clamp-1 ${config.accentText}`}>
                        {item.genero || 'Gênero não informado'}
                      </p>
                      {metaLine.length > 0 && (
                        <p className="text-xs text-slate-400 tabular-nums">
                          {metaLine.join(' · ')}
                        </p>
                      )}
                    </div>

                    {item.tipo !== 'Filme' && progress.total > 0 && (
                      <div className="space-y-1 pt-1">
                        <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
                          <span>
                            {progress.watched}/{progress.total} ep.
                          </span>
                          <span>{progress.percent}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              progress.status === 'concluidos'
                                ? 'bg-emerald-500'
                                : 'bg-blue-500'
                            }`}
                            style={{ width: `${progress.percent}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="pt-2.5 mt-auto border-t border-slate-800/80 flex justify-between items-center text-xs">
                      <span className="text-amber-400 font-medium flex items-center gap-0.5">
                        {item.avaliacao > 0 ? (
                          Array.from({ length: item.avaliacao }).map((_, idx) => (
                            <Star key={idx} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          ))
                        ) : (
                          <span className="text-slate-500">Sem nota</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteItem(item.id);
                        }}
                        className="text-rose-400 hover:text-rose-300 transition font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Apagar</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    );
  };

  const renderDetails = () => {
    if (!openItem) return null;
    const done = isItemDone(openItem);
    const accentText =
      openItem.tipo === 'Filme'
        ? 'text-cyan-400'
        : openItem.tipo === 'Série'
          ? 'text-indigo-400'
          : 'text-pink-400';

    const temporadasChaves = Object.keys(openItem.temporadasDados || {}).sort(
      (a, b) => Number(a) - Number(b)
    );
    const listaEps = openItem.temporadasDados?.[selectedTemp] || [];

    return (
      <section className="space-y-6 sm:space-y-8">
        <header className="bg-slate-900/60 border border-slate-800/60 p-4 sm:p-6 rounded-2xl backdrop-blur-md shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setSubPage(activeCategory)}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-3.5 sm:px-4 py-2 rounded-xl border border-slate-700 transition flex items-center space-x-2 cursor-pointer whitespace-nowrap text-xs sm:text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar</span>
            </button>
            <div className="min-w-0">
              <span className={`text-[11px] sm:text-xs uppercase tracking-widest font-bold ${accentText}`}>
                {openItem.tipo}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1 break-words">{openItem.nome}</h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => openReplaceModal(openItem)}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold px-3.5 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Trocar Título</span>
            </button>
            <button
              type="button"
              onClick={handleReloadInfo}
              disabled={isReloading}
              className="bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/40 text-xs font-semibold px-3.5 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isReloading ? 'animate-spin' : ''}`} />
              <span>Recarregar Info</span>
            </button>
            <button
              type="button"
              onClick={openEditModal}
              className="bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold px-3.5 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Editar Título</span>
            </button>
          </div>
        </header>

        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
          {openItem.banner && (
            <div className="relative h-40 sm:h-52 w-full bg-slate-950 overflow-hidden">
              <img
                src={openItem.banner}
                alt={`Banner de ${openItem.nome}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-60"
                onError={(e) => {
                  (e.currentTarget.parentElement as HTMLElement).style.display = 'none';
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent" />
            </div>
          )}

          <div className={`p-4 sm:p-6 lg:p-8 ${openItem.banner ? '-mt-16 relative z-10' : ''}`}>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 sm:gap-8 items-start">
            <div className="md:col-span-1 max-w-[260px] mx-auto md:max-w-none w-full overflow-hidden rounded-2xl shadow-2xl bg-slate-950 aspect-[2/3] flex items-center justify-center border border-slate-800/80">
              <PosterImage
                src={openItem.poster}
                alt={openItem.nome}
                tipo={openItem.tipo}
                className="w-full h-full object-cover object-top"
              />
            </div>

            <div className="md:col-span-3 space-y-5">
              <div className="space-y-1.5">
                <p className={`text-xs font-semibold ${accentText}`}>
                  {[
                    openItem.genero,
                    openItem.source ? getMediaSourceLabel(openItem.source) : undefined,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-white break-words">
                  {openItem.nome}
                </h3>
                {openItem.tituloOriginal && (
                  <p className="text-xs text-slate-400">
                    Título original: {openItem.tituloOriginal}
                  </p>
                )}
                <p className="text-xs text-slate-300 tabular-nums pt-1">
                  {[
                    openItem.lancamento
                      ? openItem.lancamento.split('-').reverse().join('/')
                      : undefined,
                    openItem.termino || undefined,
                    openItem.duracao || undefined,
                    openItem.notaExterna
                      ? `Avaliação externa ${openItem.notaExterna.toFixed(1)}/10`
                      : undefined,
                    done ? 'Concluído' : 'Não concluído',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>

              {(openItem.diretor || openItem.elenco) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300 border-t border-slate-800/80 pt-4">
                  {openItem.diretor && (
                    <div>
                      <span className="text-slate-500 block">Direção / Estúdio</span>
                      <span className="font-medium text-slate-200">{openItem.diretor}</span>
                    </div>
                  )}
                  {openItem.elenco && (
                    <div>
                      <span className="text-slate-500 block">Elenco principal</span>
                      <span className="font-medium text-slate-200">{openItem.elenco}</span>
                    </div>
                  )}
                </div>
              )}

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Sinopse
                </h4>
                <p className="text-sm text-slate-300 leading-relaxed bg-slate-950/60 p-4 rounded-2xl border border-slate-800/80">
                  {openItem.resumo}
                </p>
              </div>

              {(openItem.ondeAssistir?.length || openItem.trailerUrl) && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4 text-xs">
                  {openItem.ondeAssistir && openItem.ondeAssistir.length > 0 ? (
                    <div className="text-slate-300">
                      <span className="text-slate-500 mr-2">Onde assistir (BR):</span>
                      <span className="font-medium text-white">
                        {openItem.ondeAssistir.join(' · ')}
                      </span>
                    </div>
                  ) : (
                    <div />
                  )}
                  {openItem.trailerUrl && /^https:\/\/www\.youtube\.com\/watch\?v=/.test(openItem.trailerUrl) && (
                    <a
                      href={openItem.trailerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 px-3.5 py-2 rounded-xl font-semibold transition whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Assistir trailer</span>
                      <ExternalLink className="w-3 h-3 opacity-80" />
                    </a>
                  )}
                </div>
              )}

              <div className="space-y-3">
                {(() => {
                  const seasonWatched = listaEps.filter((ep) => ep.assistido).length;
                  const seasonTotal = listaEps.length;
                  const seasonPct =
                    seasonTotal > 0 ? Math.round((seasonWatched / seasonTotal) * 100) : 0;
                  const allSeasonDone = seasonTotal > 0 && seasonWatched === seasonTotal;

                  return (
                    <>
                      <div className="flex flex-wrap justify-between items-center gap-3">
                        <div className="space-y-0.5">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Episódios &amp; Progresso
                          </h4>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {seasonWatched}/{seasonTotal} assistidos · {seasonPct}%
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {seasonTotal > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setSeasonWatchedAll(openItem.id, selectedTemp, !allSeasonDone)
                              }
                              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                            >
                              {allSeasonDone ? (
                                <>
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Desmarcar temp.</span>
                                </>
                              ) : (
                                <>
                                  <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                                  <span>Marcar temp. inteira</span>
                                </>
                              )}
                            </button>
                          )}
                          <select
                            value={selectedTemp}
                            onChange={(e) => setSelectedTemp(e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-white text-xs font-semibold focus:outline-none focus:border-blue-500 cursor-pointer"
                          >
                            {temporadasChaves.map((t) => (
                              <option key={t} value={t}>
                                Temporada {t}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {seasonTotal > 1 && (
                        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              allSeasonDone ? 'bg-emerald-500' : 'bg-blue-500'
                            }`}
                            style={{ width: `${seasonPct}%` }}
                          />
                        </div>
                      )}
                    </>
                  );
                })()}

                <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
                  {listaEps.map((ep, idx) => (
                    <div
                      key={`${selectedTemp}-${idx}`}
                      className="flex items-center justify-between gap-3 bg-slate-950 px-4 py-3 rounded-xl border border-slate-800 text-sm"
                    >
                      <div className="space-y-1 min-w-0">
                        <span className="text-slate-200 block break-words">{ep.nome}</span>
                        {ep.assistido && ep.dataCheck && (
                          <span className="text-[11px] text-slate-500 block font-mono tabular-nums">
                            Check em: {ep.dataCheck}
                          </span>
                        )}
                      </div>
                      <label className="flex items-center space-x-2 cursor-pointer select-none shrink-0">
                        <span
                          className={`text-xs font-semibold ${
                            ep.assistido ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        >
                          {ep.assistido ? 'Assistido' : 'Não Assistido'}
                        </span>
                        <input
                          type="checkbox"
                          checked={ep.assistido}
                          onChange={() => toggleEpisodio(openItem.id, selectedTemp, idx)}
                          className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-950 p-4 sm:p-6 rounded-2xl border border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Minha Avaliação
                  </h4>
                  <p className="text-xs text-slate-500">Selecione de 1 a 5 estrelas</p>
                </div>
                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                  <select
                    value={selectedRating}
                    onChange={(e) => setSelectedRating(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                  >
                    <option value={5}>5 estrelas (5/5)</option>
                    <option value={4}>4 estrelas (4/5)</option>
                    <option value={3}>3 estrelas (3/5)</option>
                    <option value={2}>2 estrelas (2/5)</option>
                    <option value={1}>1 estrela (1/5)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleSaveRating(openItem.id)}
                    className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition shadow-lg shadow-blue-600/20 cursor-pointer"
                  >
                    Salvar
                  </button>
                </div>
              </div>
            </div>
          </div>
          </div>
        </div>
      </section>
    );
  };

  return (
    <>
      {subPage === 'main' && (
        <section className="space-y-6 sm:space-y-8">
          <header className="bg-slate-900/60 border border-slate-800/60 p-4 sm:p-6 rounded-2xl backdrop-blur-md shadow-xl flex justify-between items-center">
            <div>
              <span className="text-[11px] sm:text-xs uppercase tracking-widest text-indigo-400 font-bold">
                Entretenimento
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">TV, Séries &amp; Animes</h2>
            </div>
          </header>

          {(() => {
            const continueList = mediaList
              .map((item) => ({ item, progress: getItemProgress(item) }))
              .filter(
                (entry) =>
                  entry.progress.status === 'assistindo' && entry.progress.nextEp !== null
              )
              .slice(0, 6);

            if (continueList.length === 0) return null;

            return (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">Continuar assistindo</h3>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {continueList.length}{' '}
                    {continueList.length === 1 ? 'em andamento' : 'em andamento'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {continueList.map(({ item, progress }) => {
                    const next = progress.nextEp!;
                    return (
                      <div
                        key={item.id}
                        className="bg-slate-900/90 border border-slate-800 hover:border-slate-700 rounded-2xl p-3.5 flex gap-3.5 items-center transition"
                      >
                        <button
                          type="button"
                          onClick={() => openDetails(item)}
                          className="w-16 aspect-[2/3] rounded-xl overflow-hidden bg-slate-950 shrink-0 cursor-pointer"
                        >
                          <PosterImage
                            src={item.poster}
                            alt={item.nome}
                            tipo={item.tipo}
                            className="w-full h-full object-cover object-top"
                          />
                        </button>

                        <div className="flex-1 min-w-0 space-y-2">
                          <button
                            type="button"
                            onClick={() => openDetails(item)}
                            className="text-left w-full cursor-pointer"
                          >
                            <p className="text-sm font-bold text-white truncate hover:text-blue-300 transition">
                              {item.nome}
                            </p>
                            <p className="text-xs text-slate-400 truncate mt-0.5 tabular-nums">
                              T{next.temp} · {next.nome}
                            </p>
                          </button>

                          <div className="space-y-1">
                            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-blue-500 rounded-full"
                                style={{ width: `${progress.percent}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] text-slate-500 tabular-nums">
                                {progress.watched}/{progress.total} · {progress.percent}%
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  toggleEpisodio(item.id, next.temp, next.epIndex)
                                }
                                className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 transition cursor-pointer whitespace-nowrap"
                              >
                                Marcar visto
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
            <button
              type="button"
              onClick={() => openCategory('filmes')}
              className="group text-left cursor-pointer bg-slate-900/90 border border-slate-800 hover:border-cyan-500/50 rounded-2xl overflow-hidden transition-all duration-300 shadow-xl hover:-translate-y-1"
            >
              <div className="h-36 bg-gradient-to-tr from-cyan-950 via-blue-900/60 to-slate-900 flex items-center justify-center">
                <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition-transform">
                  <Film className="w-7 h-7" />
                </div>
              </div>
              <div className="p-5 bg-slate-900">
                <div className="flex items-baseline justify-between mb-3">
                  <h3 className="text-xl font-bold text-white">Filmes</h3>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {mediaList.filter((m) => m.tipo === 'Filme').length} títulos
                  </span>
                </div>
                <div className="h-1 w-full bg-cyan-400 rounded-full" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => openCategory('series')}
              className="group text-left cursor-pointer bg-slate-900/90 border border-slate-800 hover:border-indigo-500/50 rounded-2xl overflow-hidden transition-all duration-300 shadow-xl hover:-translate-y-1"
            >
              <div className="h-36 bg-gradient-to-tr from-indigo-950 via-purple-900/60 to-slate-900 flex items-center justify-center">
                <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform">
                  <Tv className="w-7 h-7" />
                </div>
              </div>
              <div className="p-5 bg-slate-900">
                <div className="flex items-baseline justify-between mb-3">
                  <h3 className="text-xl font-bold text-white">Séries</h3>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {mediaList.filter((m) => m.tipo === 'Série').length} títulos
                  </span>
                </div>
                <div className="h-1 w-full bg-indigo-400 rounded-full" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => openCategory('animes')}
              className="group text-left cursor-pointer bg-slate-900/90 border border-slate-800 hover:border-pink-500/50 rounded-2xl overflow-hidden transition-all duration-300 shadow-xl hover:-translate-y-1"
            >
              <div className="h-36 bg-gradient-to-tr from-pink-950 via-rose-900/60 to-slate-900 flex items-center justify-center">
                <div className="w-14 h-14 rounded-2xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-400 group-hover:scale-110 transition-transform">
                  <Video className="w-7 h-7" />
                </div>
              </div>
              <div className="p-5 bg-slate-900">
                <div className="flex items-baseline justify-between mb-3">
                  <h3 className="text-xl font-bold text-white">Animes</h3>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {mediaList.filter((m) => m.tipo === 'Anime').length} títulos
                  </span>
                </div>
                <div className="h-1 w-full bg-pink-400 rounded-full" />
              </div>
            </button>
          </div>
        </section>
      )}

      {(subPage === 'filmes' || subPage === 'series' || subPage === 'animes') &&
        renderCatalogSubpage(subPage)}

      {subPage === 'detalhes' && renderDetails()}

      <MediaSearchModal
        isOpen={isSearchModalOpen}
        mode={searchModalMode}
        initialType={searchModalType}
        initialQuery={searchModalInitialQuery}
        onClose={() => setIsSearchModalOpen(false)}
        onSelectMedia={handleSelectFetchedMedia}
        onManualAdd={handleManualAdd}
      />

      {/* MODAL EDITAR TÍTULO & EPISÓDIOS */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-8 shadow-2xl space-y-5 sm:space-y-6 my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Pencil className="w-5 h-5 text-amber-400" />
                <span>Editar Informações & Episódios</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleEditSubmit}
              className="space-y-6 max-h-[75dvh] overflow-y-auto pr-2"
            >
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  Dados Principais
                </h4>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Nome do Título
                  </label>
                  <input
                    type="text"
                    required
                    value={editNome}
                    onChange={(e) => setEditNome(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Categoria (Tipo)
                    </label>
                    <select
                      value={editTipo}
                      onChange={(e) => setEditTipo(e.target.value as MediaType)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-500"
                    >
                      <option value="Filme">Filme</option>
                      <option value="Série">Série</option>
                      <option value="Anime">Anime</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Gênero
                    </label>
                    <input
                      type="text"
                      value={editGenero}
                      onChange={(e) => setEditGenero(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Lançamento
                    </label>
                    <input
                      type="date"
                      value={editLancamento}
                      onChange={(e) => setEditLancamento(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-xs focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Término
                    </label>
                    <input
                      type="text"
                      value={editTermino}
                      onChange={(e) => setEditTermino(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-xs focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Temporadas
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={editTemporadas}
                      onChange={(e) => setEditTemporadas(Number(e.target.value) || 1)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-xs focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  <div className="w-20 aspect-[2/3] rounded-xl overflow-hidden bg-slate-950 border border-slate-800 shrink-0">
                    <PosterImage
                      src={editPoster}
                      alt={editNome || 'Poster'}
                      tipo={editTipo}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="flex-1 w-full space-y-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                      URL do Poster (Imagem)
                    </label>
                    <input
                      type="text"
                      value={editPoster}
                      onChange={(e) => setEditPoster(e.target.value)}
                      placeholder="https://..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-500"
                    />
                    {openItem && (
                      <button
                        type="button"
                        onClick={() => openReplaceModal(openItem)}
                        className="text-xs font-semibold text-blue-400 hover:text-blue-300 transition flex items-center gap-1.5 cursor-pointer pt-1"
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>Buscar outra capa e dados no catálogo</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-800 pt-4 space-y-4">
                <h4 className="text-xs font-bold text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>Colar Episódios em Massa (Excel / Planilha)</span>
                </h4>

                <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
                  <p className="text-[11px] text-slate-400">
                    Pode copiar as colunas diretamente de uma tabela (ex: Temporada | Episódio |
                    Título) e colar no campo abaixo:
                  </p>
                  <textarea
                    rows={4}
                    value={bulkTextarea}
                    onChange={(e) => setBulkTextarea(e.target.value)}
                    placeholder="Cole aqui os dados copiados da tabela..."
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-xs font-mono focus:outline-none focus:border-blue-500"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleBulkPaste}
                      className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition shadow-lg flex items-center space-x-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar Episódios Colados</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold text-slate-400 uppercase">
                    Episódios Cadastrados Atualmente:
                  </label>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {Object.keys(tempEdicaoMap).length === 0 ? (
                      <p className="text-xs text-slate-500 italic">
                        Nenhum episódio cadastrado ainda.
                      </p>
                    ) : (
                      Object.entries(tempEdicaoMap).map(([temp, eps]) =>
                        eps.map((ep, idx) => (
                          <div
                            key={`${temp}-${idx}`}
                            className="flex items-center justify-between bg-slate-900 px-3 py-2 rounded-xl border border-slate-800 text-xs"
                          >
                            <span className="text-slate-200">
                              <strong>
                                T{temp} - E{idx + 1}:
                              </strong>{' '}
                              {ep.nome}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveEpManual(temp, idx)}
                              className="text-rose-400 hover:text-rose-300 px-2 py-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-sm px-5 py-2.5 rounded-xl transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-amber-600 hover:bg-amber-500 text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition shadow-lg cursor-pointer"
                >
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
