import React, { useEffect, useRef, useState } from 'react';
import {
  Film,
  Loader2,
  Search,
  Star,
  Tv,
  Video,
  X,
  AlertCircle,
  Plus,
  RefreshCw,
} from 'lucide-react';
import type { MediaType } from '../types';
import {
  fetchMediaDetailsById,
  getMediaSourceLabel,
  searchMediaCatalog,
  type FetchedMediaData,
  type MediaSearchResult,
} from '../services/mediaApi';

interface PosterThumbProps {
  src?: string;
  alt: string;
  tipo: MediaType;
  className?: string;
}

const PosterThumb: React.FC<PosterThumbProps> = ({ src, alt, tipo, className = '' }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showFallback = !src || failedSrc === src;

  if (showFallback) {
    const Icon = tipo === 'Filme' ? Film : tipo === 'Série' ? Tv : Video;
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 flex flex-col items-center justify-center p-3 text-center ${className}`}
      >
        <Icon className="w-7 h-7 text-slate-500 mb-1.5" />
        <span className="text-[11px] font-medium text-slate-400 line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src || '')}
      className={className}
    />
  );
};

interface MediaSearchModalProps {
  isOpen: boolean;
  mode: 'add' | 'replace';
  initialType: MediaType;
  initialQuery?: string;
  onClose: () => void;
  onSelectMedia: (data: FetchedMediaData) => void;
  onManualAdd?: (name: string, tipo: MediaType) => void;
}

const TYPES: { id: MediaType; label: string; placeholder: string }[] = [
  { id: 'Filme', label: 'Filme', placeholder: 'Ex: Interestelar, Matrix, Vingadores...' },
  { id: 'Série', label: 'Série', placeholder: 'Ex: Breaking Bad, The Last of Us, Dark...' },
  { id: 'Anime', label: 'Anime', placeholder: 'Ex: Solo Leveling, Naruto, Frieren...' },
];

export const MediaSearchModal: React.FC<MediaSearchModalProps> = ({
  isOpen,
  mode,
  initialType,
  initialQuery = '',
  onClose,
  onSelectMedia,
  onManualAdd,
}) => {
  const [selectedType, setSelectedType] = useState<MediaType>(initialType);
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<MediaSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [importingKey, setImportingKey] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [providerUsed, setProviderUsed] = useState<string>('');
  const [tmdbEnabled, setTmdbEnabled] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedType(initialType);
    setQuery(initialQuery);
    setResults([]);
    setHasSearched(false);
    setSearchError(null);
    setImportError(null);
    setImportingKey(null);
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      clearTimeout(t);
      abortRef.current?.abort();
    };
  }, [isOpen, initialType, initialQuery]);

  const runSearch = async (term: string, tipo: MediaType) => {
    const clean = term.trim();
    if (clean.length < 2) {
      setResults([]);
      setHasSearched(false);
      setSearchError(null);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsSearching(true);
    setSearchError(null);
    setImportError(null);

    try {
      const resp = await searchMediaCatalog(clean, tipo, controller.signal);
      if (controller.signal.aborted) return;
      setHasSearched(true);
      setTmdbEnabled(Boolean(resp.tmdbEnabled));
      setProviderUsed(resp.provider || '');
      if (!resp.ok) {
        setResults([]);
        setSearchError(resp.error || 'Erro ao buscar títulos.');
      } else {
        setResults(resp.results);
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setHasSearched(true);
      setResults([]);
      setSearchError('Falha de comunicação ao consultar os catálogos.');
    } finally {
      if (!controller.signal.aborted) {
        setIsSearching(false);
      }
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const clean = query.trim();
    if (clean.length < 2) {
      setResults([]);
      setHasSearched(false);
      setSearchError(null);
      return;
    }

    const timer = setTimeout(() => {
      runSearch(clean, selectedType);
    }, 350);

    return () => clearTimeout(timer);
  }, [query, selectedType, isOpen]);

  if (!isOpen) return null;

  const activeConfig = TYPES.find((t) => t.id === selectedType) || TYPES[0];
  const isImporting = importingKey !== null;

  const handleSelectResult = async (item: MediaSearchResult) => {
    if (isImporting) return;
    const key = `${item.source}:${item.externalId}`;
    setImportingKey(key);
    setImportError(null);

    try {
      const details = await fetchMediaDetailsById(item.source, item.externalId, item.tipo);
      // Garante fallback de imagem/ano/nota vindos da lista caso detalhe venha sem algum campo
      const enriched: FetchedMediaData = {
        ...details,
        poster: details.poster || item.poster,
        banner: details.banner || item.banner,
        notaExterna: details.notaExterna ?? item.nota,
        tituloOriginal: details.tituloOriginal || item.tituloOriginal,
      };
      onSelectMedia(enriched);
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'Não foi possível importar este título. Tente outro resultado.'
      );
      setImportingKey(null);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query, selectedType);
  };

  const accentBtn =
    selectedType === 'Filme'
      ? 'bg-cyan-600 hover:bg-cyan-500 text-white'
      : selectedType === 'Série'
        ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
        : 'bg-pink-600 hover:bg-pink-500 text-white';

  return (
    <div
      className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'add' ? 'Pesquisar e adicionar título' : 'Buscar nova correspondência'}
    >
      <div className="bg-slate-900 border border-slate-800 w-full max-w-4xl max-h-[92dvh] rounded-3xl shadow-2xl flex flex-col overflow-hidden my-auto">
        {/* Cabeçalho */}
        <div className="px-5 sm:px-7 py-4 sm:py-5 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-bold text-white truncate">
              {mode === 'add' ? 'Pesquisar no Catálogo' : 'Trocar Correspondência & Capa'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {tmdbEnabled
                ? 'Catálogo TMDB em português ativo'
                : selectedType === 'Anime'
                  ? 'Busca ao vivo em AniList e Kitsu'
                  : 'Busca ao vivo em IMDb / Cinemeta'}
            </p>
          </div>
          <button
            type="button"
            disabled={isImporting}
            onClick={onClose}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer shrink-0 disabled:opacity-40"
            aria-label="Fechar busca"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra de categoria e busca */}
        <div className="px-5 sm:px-7 pt-4 sm:pt-5 pb-4 border-b border-slate-800/80 space-y-3 shrink-0 bg-slate-900/80">
          <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800 w-full sm:w-fit">
            {TYPES.map((t) => {
              const active = selectedType === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={isImporting}
                  onClick={() => setSelectedType(t.id)}
                  className={`flex-1 sm:flex-initial px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-slate-800 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                disabled={isImporting}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={activeConfig.placeholder}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-500 transition disabled:opacity-60"
              />
              {query && !isImporting && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 p-1 cursor-pointer"
                  aria-label="Limpar pesquisa"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={isSearching || isImporting || query.trim().length < 2}
              className={`${accentBtn} px-5 py-2.5 rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Buscando...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Buscar</span>
                </>
              )}
            </button>
          </form>

          {importError && (
            <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 px-3.5 py-2.5 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{importError}</span>
            </div>
          )}
        </div>

        {/* Área de resultados */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 min-h-[260px]">
          {isSearching ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 sm:gap-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="space-y-2.5 animate-pulse">
                  <div className="aspect-[2/3] w-full bg-slate-800/80 rounded-xl" />
                  <div className="h-3.5 bg-slate-800 rounded w-4/5" />
                  <div className="h-2.5 bg-slate-800/70 rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : searchError ? (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center gap-3 py-8">
              <AlertCircle className="w-9 h-9 text-rose-400" />
              <div className="space-y-1 max-w-md">
                <p className="text-sm font-semibold text-white">Falha ao consultar catálogo</p>
                <p className="text-xs text-slate-400">{searchError}</p>
              </div>
              <button
                type="button"
                onClick={() => runSearch(query, selectedType)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tentar novamente</span>
              </button>
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="tabular-nums">
                  {results.length} {results.length === 1 ? 'resultado encontrado' : 'resultados encontrados'}
                  {providerUsed ? ` · Fonte: ${getMediaSourceLabel(providerUsed as MediaSearchResult['source']) || providerUsed}` : ''}
                </span>
                <span>Clique no título desejado</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 sm:gap-4">
                {results.map((item) => {
                  const key = `${item.source}:${item.externalId}`;
                  const importingThis = importingKey === key;
                  const metaParts = [
                    item.ano,
                    item.totalEpisodios ? `${item.totalEpisodios} ep.` : undefined,
                    item.status,
                  ].filter(Boolean);

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={isImporting}
                      onClick={() => handleSelectResult(item)}
                      className={`group text-left rounded-xl overflow-hidden bg-slate-950 border transition flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        importingThis
                          ? 'border-blue-500 ring-2 ring-blue-500/30'
                          : 'border-slate-800 hover:border-slate-600'
                      } ${isImporting && !importingThis ? 'opacity-45 cursor-not-allowed' : ''}`}
                    >
                      <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-950">
                        <PosterThumb
                          src={item.poster}
                          alt={item.nome}
                          tipo={item.tipo}
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
                        />
                        {importingThis && (
                          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center p-3 text-center gap-2">
                            <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
                            <span className="text-[11px] font-semibold text-white leading-tight">
                              Carregando dados e episódios...
                            </span>
                          </div>
                        )}
                        {item.nota && !importingThis && (
                          <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                            <span className="text-[11px] font-semibold tabular-nums text-amber-300 bg-slate-950/85 px-1.5 py-0.5 rounded flex items-center gap-1">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              {item.nota.toFixed(1)}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="p-2.5 space-y-1 flex-1 flex flex-col">
                        <p className="text-xs sm:text-[13px] font-semibold text-white line-clamp-2 leading-snug group-hover:text-blue-300 transition-colors">
                          {item.nome}
                        </p>
                        {item.tituloOriginal && (
                          <p className="text-[11px] text-slate-500 line-clamp-1">
                            {item.tituloOriginal}
                          </p>
                        )}
                        {metaParts.length > 0 && (
                          <p className="text-[11px] text-slate-400 tabular-nums mt-auto pt-1">
                            {metaParts.join(' · ')}
                          </p>
                        )}
                        {item.genero && (
                          <p className="text-[10px] text-slate-500 line-clamp-1">{item.genero}</p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : hasSearched ? (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center gap-3 py-8">
              <Search className="w-9 h-9 text-slate-600" />
              <div className="space-y-1 max-w-md">
                <p className="text-sm font-semibold text-white">
                  Nenhum resultado encontrado para &ldquo;{query.trim()}&rdquo;
                </p>
                <p className="text-xs text-slate-400">
                  Tente usar o nome em inglês ou verifique se a categoria ({selectedType}) está correta.
                </p>
              </div>
              {mode === 'add' && onManualAdd && query.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => onManualAdd(query.trim(), selectedType)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar &ldquo;{query.trim()}&rdquo; manualmente</span>
                </button>
              )}
            </div>
          ) : (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center gap-2 py-8">
              <Film className="w-9 h-9 text-slate-600" />
              <p className="text-sm font-semibold text-slate-200">
                Digite pelo menos 2 letras para pesquisar
              </p>
              <p className="text-xs text-slate-500 max-w-md">
                Escolha o título exato pela capa, ano e nota antes de importar sinopse, poster e lista de episódios.
              </p>
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="px-5 sm:px-7 py-3.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-slate-950/50">
          {mode === 'add' && onManualAdd ? (
            <button
              type="button"
              disabled={isImporting || query.trim().length === 0}
              onClick={() => onManualAdd(query.trim(), selectedType)}
              className="text-xs text-slate-400 hover:text-white transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Não encontrou? Adicionar manualmente
            </button>
          ) : (
            <span className="text-xs text-slate-500">
              Seu progresso de episódios assistidos será mantido.
            </span>
          )}
          <button
            type="button"
            disabled={isImporting}
            onClick={onClose}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl transition cursor-pointer disabled:opacity-40"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
