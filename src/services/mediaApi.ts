import { buildApiUrl } from '../utils/api';
import type { Episode, MediaItem, MediaSource, MediaType } from '../types';

export interface MediaSearchResult {
  source: Exclude<MediaSource, 'manual'>;
  externalId: string;
  nome: string;
  tituloOriginal?: string;
  tipo: MediaType;
  ano?: string;
  genero?: string;
  nota?: number;
  poster: string;
  banner?: string;
  totalEpisodios?: number;
  status?: string;
  resumoCurto?: string;
}

export interface FetchedMediaData {
  source: Exclude<MediaSource, 'manual'>;
  externalId: string;
  nome: string;
  tituloOriginal?: string;
  tipo: MediaType;
  genero: string;
  resumo: string;
  lancamento: string;
  termino: string;
  temporadas: number;
  poster: string;
  banner?: string;
  notaExterna?: number;
  duracao?: string;
  diretor?: string;
  elenco?: string;
  ondeAssistir?: string[];
  trailerUrl?: string;
  temporadasDados: Record<string, Episode[]>;
}

export interface MediaSearchResponse {
  ok: boolean;
  provider?: string;
  tmdbEnabled?: boolean;
  results: MediaSearchResult[];
  error?: string;
}

export function getMediaSourceLabel(source?: MediaSource): string {
  switch (source) {
    case 'tmdb':
      return 'TMDB (PT-BR)';
    case 'cinemeta':
      return 'IMDb / Cinemeta';
    case 'anilist':
      return 'AniList';
    case 'kitsu':
      return 'Kitsu';
    case 'tvmaze':
      return 'TVMaze';
    case 'manual':
      return 'Manual';
    default:
      return '';
  }
}

export function normalizarTemporadasSequenciais(
  temporadasDados: Record<string, Episode[]> | undefined | null
): Record<string, Episode[]> {
  const dados = temporadasDados && typeof temporadasDados === 'object' ? temporadasDados : {};
  const chavesOrdenadas = Object.keys(dados).sort((a, b) => {
    const numeroA = Number(a);
    const numeroB = Number(b);
    if (Number.isFinite(numeroA) && Number.isFinite(numeroB)) return numeroA - numeroB;
    return a.localeCompare(b, undefined, { numeric: true });
  });

  const temporadasNormalizadas: Record<string, Episode[]> = {};
  chavesOrdenadas.forEach((chaveOriginal, indice) => {
    temporadasNormalizadas[String(indice + 1)] = Array.isArray(dados[chaveOriginal])
      ? dados[chaveOriginal]
      : [];
  });
  return temporadasNormalizadas;
}

/**
 * Mescla episódios recarregados da API preservando o progresso já marcado
 * (assistido e dataCheck) de cada temporada/episódio.
 */
export function mergeEpisodesPreservingProgress(
  existing: Record<string, Episode[]> | undefined,
  incoming: Record<string, Episode[]>
): Record<string, Episode[]> {
  const merged: Record<string, Episode[]> = {};
  const existingSafe = existing || {};

  Object.entries(incoming).forEach(([tempKey, eps]) => {
    const oldList = existingSafe[tempKey] || [];
    merged[tempKey] = eps.map((ep, idx) => {
      const oldEp = oldList[idx];
      if (oldEp && oldEp.assistido) {
        return {
          ...ep,
          assistido: true,
          dataCheck: oldEp.dataCheck || '',
        };
      }
      return ep;
    });
  });

  // Mantém temporadas extras criadas manualmente se a API retornar menos
  Object.entries(existingSafe).forEach(([tempKey, oldList]) => {
    if (!merged[tempKey] && oldList.some((ep) => ep.assistido)) {
      merged[tempKey] = oldList;
    }
  });

  return normalizarTemporadasSequenciais(merged);
}

export async function searchMediaCatalog(
  query: string,
  tipo: MediaType,
  signal?: AbortSignal
): Promise<MediaSearchResponse> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return { ok: true, results: [] };
  }

  const params = new URLSearchParams({
    q: trimmed,
    type: tipo,
  });

  const resp = await fetch(buildApiUrl(`/api/media/search?${params.toString()}`), { signal });
  const data = await resp.json().catch(() => null);

  if (!resp.ok || !data) {
    return {
      ok: false,
      results: [],
      error: data?.error || 'Não foi possível pesquisar nos catálogos agora.',
    };
  }

  return {
    ok: Boolean(data.ok),
    provider: data.provider,
    tmdbEnabled: Boolean(data.tmdbEnabled),
    results: Array.isArray(data.results) ? data.results : [],
    error: data.error,
  };
}

export async function fetchMediaDetailsById(
  source: Exclude<MediaSource, 'manual'>,
  externalId: string,
  tipo: MediaType,
  signal?: AbortSignal
): Promise<FetchedMediaData> {
  const params = new URLSearchParams({
    source,
    id: externalId,
    type: tipo,
  });

  const resp = await fetch(buildApiUrl(`/api/media/details?${params.toString()}`), { signal });
  const payload = await resp.json().catch(() => null);

  if (!resp.ok || !payload?.ok || !payload?.data) {
    throw new Error(payload?.error || 'Falha ao carregar detalhes do título.');
  }

  return payload.data as FetchedMediaData;
}

export async function refreshMediaItemFromCatalog(
  item: MediaItem
): Promise<FetchedMediaData | null> {
  if (item.source && item.source !== 'manual' && item.externalId) {
    return fetchMediaDetailsById(item.source, item.externalId, item.tipo);
  }

  const search = await searchMediaCatalog(item.nome, item.tipo);
  if (!search.ok || search.results.length === 0) return null;

  const first = search.results[0];
  return fetchMediaDetailsById(first.source, first.externalId, item.tipo);
}
