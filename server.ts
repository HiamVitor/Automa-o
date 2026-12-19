import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { registerWhatsAppRoutes } from './serverWhatsapp.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function isSafeExternalHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === 'metadata.google.internal' ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeText(raw: unknown, maxLen = 1000): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function normalizeOrigin(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  const appOrigin = normalizeOrigin(process.env.APP_URL);
  if (appOrigin) allowed.add(appOrigin);

  const rawList = (process.env.ALLOWED_ORIGINS || '').split(',');
  for (const item of rawList) {
    const origin = normalizeOrigin(item);
    if (origin) allowed.add(origin);
  }
  return allowed;
}

function isOriginAllowedForRequest(req: Request, originHeader: string): boolean {
  const normalized = normalizeOrigin(originHeader);
  if (!normalized) return false;

  const hostHeader = (
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0]
      : '') ||
    req.headers.host ||
    ''
  )
    .trim()
    .toLowerCase();

  if (hostHeader) {
    try {
      if (new URL(normalized).host.toLowerCase() === hostHeader) {
        return true;
      }
    } catch {
      return false;
    }
  }

  if (getAllowedOrigins().has(normalized)) {
    return true;
  }

  if (process.env.NODE_ENV !== 'production') {
    try {
      const parsed = new URL(normalized);
      if (
        parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.use('/api', (req: Request, res: Response, next) => {
    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    const normalizedOrigin = normalizeOrigin(originHeader);
    const isCrossOrigin = Boolean(originHeader);
    const allowed = !isCrossOrigin || isOriginAllowedForRequest(req, originHeader);

    if (isCrossOrigin) {
      res.setHeader('Vary', 'Origin');
      if (allowed && normalizedOrigin) {
        res.setHeader('Access-Control-Allow-Origin', normalizedOrigin);
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        res.setHeader('Access-Control-Max-Age', '600');
      }
    }

    if (req.method === 'OPTIONS') {
      res.status(allowed ? 204 : 403).end();
      return;
    }

    if (!allowed && req.method !== 'GET' && req.method !== 'HEAD') {
      res.status(403).json({
        ok: false,
        error: 'Origem não autorizada. Adicione este endereço em ALLOWED_ORIGINS no servidor.',
      });
      return;
    }

    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'automacao-casa',
      version: 1,
      timestamp: new Date().toISOString(),
    });
  });

  registerWhatsAppRoutes(app, __dirname);

  app.post('/api/automacao/trigger', async (req: Request, res: Response) => {
    const safeUrl = isSafeExternalHttpUrl(req.body?.webhookUrl);
    const deviceId = sanitizeText(req.body?.deviceId, 80);
    const nome = sanitizeText(req.body?.nome, 120);
    const ativo = Boolean(req.body?.ativo);

    if (!safeUrl) {
      res.status(400).json({
        ok: false,
        error: 'URL de webhook inválida ou restrita (use URL pública HTTPS/HTTP).',
      });
      return;
    }

    try {
      const resp = await fetch(safeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId,
          nome,
          ativo,
          state: ativo ? 'on' : 'off',
          timestamp: new Date().toISOString(),
          source: 'automacao-casa',
        }),
        signal: AbortSignal.timeout(8000),
      });
      res.json({ ok: resp.ok, status: resp.status });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Não foi possível contactar o webhook do dispositivo.',
      });
    }
  });

  // ---------------------------------------------------------------------------
  // Catálogo de Filmes, Séries e Animes (proxy server-side com cache em memória)
  // ---------------------------------------------------------------------------
  type ServerMediaType = 'Filme' | 'Série' | 'Anime';
  type ServerMediaSource = 'tmdb' | 'cinemeta' | 'anilist' | 'kitsu' | 'tvmaze';

  interface ServerMediaSearchItem {
    source: ServerMediaSource;
    externalId: string;
    nome: string;
    tituloOriginal?: string;
    tipo: ServerMediaType;
    ano?: string;
    genero?: string;
    nota?: number;
    poster: string;
    banner?: string;
    totalEpisodios?: number;
    status?: string;
    resumoCurto?: string;
  }

  interface ServerEpisode {
    nome: string;
    assistido: boolean;
    dataCheck: string;
  }

  interface ServerMediaDetails {
    source: ServerMediaSource;
    externalId: string;
    nome: string;
    tituloOriginal?: string;
    tipo: ServerMediaType;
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
    temporadasDados: Record<string, ServerEpisode[]>;
  }

  const MEDIA_CACHE_MAX = 400;
  const mediaSearchCache = new Map<string, { exp: number; data: ServerMediaSearchItem[] }>();
  const mediaDetailsCache = new Map<string, { exp: number; data: ServerMediaDetails }>();
  const translationCache = new Map<string, { exp: number; text: string }>();

  const GENRE_PT_MAP: Record<string, string> = {
    action: 'Ação',
    adventure: 'Aventura',
    animation: 'Animação',
    anime: 'Anime',
    biography: 'Biografia',
    comedy: 'Comédia',
    crime: 'Crime',
    documentary: 'Documentário',
    drama: 'Drama',
    family: 'Família',
    fantasy: 'Fantasia',
    'film-noir': 'Noir',
    history: 'História',
    horror: 'Terror',
    mecha: 'Mecha',
    music: 'Música',
    musical: 'Musical',
    mystery: 'Mistério',
    psychological: 'Psicológico',
    romance: 'Romance',
    'sci-fi': 'Ficção Científica',
    'science fiction': 'Ficção Científica',
    'sci-fi & fantasy': 'Ficção & Fantasia',
    'action & adventure': 'Ação & Aventura',
    short: 'Curta',
    'slice of life': 'Cotidiano',
    sport: 'Esporte',
    sports: 'Esporte',
    supernatural: 'Sobrenatural',
    thriller: 'Suspense',
    war: 'Guerra',
    western: 'Faroeste',
    mahou: 'Magia',
    'mahou shoujo': 'Garota Mágica',
    ecchi: 'Ecchi',
    hentai: 'Adulto',
  };

  function cacheGet<T>(map: Map<string, { exp: number; data: T }>, key: string): T | null {
    const hit = map.get(key);
    if (!hit) return null;
    if (Date.now() > hit.exp) {
      map.delete(key);
      return null;
    }
    return hit.data;
  }

  function cacheSet<T>(map: Map<string, { exp: number; data: T }>, key: string, data: T, ttlMs: number) {
    if (map.size >= MEDIA_CACHE_MAX) {
      const firstKey = map.keys().next().value;
      if (firstKey !== undefined) map.delete(firstKey);
    }
    map.set(key, { exp: Date.now() + ttlMs, data });
  }

  function safeImageUrl(raw: unknown): string {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
      return parsed.toString();
    } catch {
      return '';
    }
  }

  function stripHtml(raw: unknown): string {
    if (typeof raw !== 'string') return '';
    return raw
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]*>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function translateGenresInstant(genres: unknown): string {
    if (!Array.isArray(genres) || genres.length === 0) return '';
    return genres
      .map((g) => {
        const s = String(g || '').trim();
        return GENRE_PT_MAP[s.toLowerCase()] || s;
      })
      .filter(Boolean)
      .slice(0, 4)
      .join(' / ');
  }

  function normalizeMediaType(raw: unknown): ServerMediaType {
    const val = String(raw || '').trim().toLowerCase();
    if (val === 'anime' || val === 'animes') return 'Anime';
    if (val === 'série' || val === 'serie' || val === 'series' || val === 'tv') return 'Série';
    return 'Filme';
  }

  function normalizeMediaSource(raw: unknown): ServerMediaSource | null {
    const val = String(raw || '').trim().toLowerCase();
    if (val === 'tmdb' || val === 'cinemeta' || val === 'anilist' || val === 'kitsu' || val === 'tvmaze') {
      return val;
    }
    return null;
  }

  function isValidExternalId(source: ServerMediaSource, id: string): boolean {
    if (!id) return false;
    if (source === 'cinemeta') return /^tt\d{5,12}$/.test(id);
    return /^\d{1,12}$/.test(id);
  }

  function mapAnimeStatusPt(status?: string): string {
    const s = String(status || '').toUpperCase();
    if (s === 'FINISHED' || s === 'ENDED') return 'Finalizado';
    if (s === 'RELEASING' || s === 'CURRENT') return 'Em andamento';
    if (s === 'NOT_YET_RELEASED' || s === 'UPCOMING') return 'Em breve';
    if (s === 'CANCELLED') return 'Cancelado';
    if (s === 'HIATUS') return 'Em hiato';
    return s ? s : 'Em andamento';
  }

  async function fetchJsonWithTimeout(url: string, init?: RequestInit, timeoutMs = 7000): Promise<any> {
    const resp = await fetch(url, {
      ...init,
      headers: {
        'User-Agent': 'AutomacaoCasaApp/1.0',
        Accept: 'application/json',
        ...(init?.headers || {}),
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
  }

  async function translateTextToPt(text: string): Promise<string> {
    const clean = text.trim();
    if (!clean) return '';
    const cacheKey = clean.slice(0, 600);
    const cached = translationCache.get(cacheKey);
    if (cached && Date.now() < cached.exp) return cached.text;

    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=pt&dt=t&q=${encodeURIComponent(clean)}`;
      const data = await fetchJsonWithTimeout(url, undefined, 5000);
      if (Array.isArray(data?.[0])) {
        const out = data[0].map((part: any) => (part?.[0] ? String(part[0]) : '')).join('').trim();
        if (out) {
          if (translationCache.size >= MEDIA_CACHE_MAX) {
            const firstKey = translationCache.keys().next().value;
            if (firstKey !== undefined) translationCache.delete(firstKey);
          }
          translationCache.set(cacheKey, { exp: Date.now() + 24 * 60 * 60 * 1000, text: out });
          return out;
        }
      }
    } catch {
      // fallback abaixo
    }

    if (clean.length <= 450) {
      try {
        const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=en|pt-BR`;
        const mm = await fetchJsonWithTimeout(mmUrl, undefined, 5000);
        const out = String(mm?.responseData?.translatedText || '').trim();
        if (out && !out.toUpperCase().includes('MYMEMORY WARNING')) {
          translationCache.set(cacheKey, { exp: Date.now() + 24 * 60 * 60 * 1000, text: out });
          return out;
        }
      } catch {
        // mantém texto original
      }
    }
    return clean;
  }

  async function translateBatchTitlesToPt(titles: string[]): Promise<string[]> {
    if (titles.length === 0) return [];
    const output = [...titles];
    const CHUNK = 18;
    const MAX_TO_TRANSLATE = 108;
    const limit = Math.min(titles.length, MAX_TO_TRANSLATE);

    const chunkPromises: Promise<void>[] = [];
    for (let i = 0; i < limit; i += CHUNK) {
      const slice = titles.slice(i, Math.min(i + CHUNK, limit));
      const sanitized = slice.map((t) => t.replace(/\r?\n/g, ' ').trim());
      const joined = sanitized.join('\n');
      chunkPromises.push(
        (async () => {
          const translated = await translateTextToPt(joined);
          const parts = translated.split(/\r?\n/);
          if (parts.length === slice.length) {
            parts.forEach((p, idx) => {
              const cleanPart = p.trim();
              if (cleanPart) output[i + idx] = cleanPart;
            });
          }
        })()
      );
    }
    await Promise.allSettled(chunkPromises);
    return output;
  }

  function normalizeSeasonsSequential(rawMap: Record<string, ServerEpisode[]>): Record<string, ServerEpisode[]> {
    const keys = Object.keys(rawMap).sort((a, b) => Number(a) - Number(b));
    const normalized: Record<string, ServerEpisode[]> = {};
    keys.forEach((key, idx) => {
      if (Array.isArray(rawMap[key]) && rawMap[key].length > 0) {
        normalized[String(idx + 1)] = rawMap[key];
      }
    });
    return normalized;
  }

  function buildMetahubPoster(imdbId: string, size: 'medium' | 'large' = 'large'): string {
    return `https://images.metahub.space/poster/${size}/${imdbId}/img`;
  }

  function buildMetahubBanner(imdbId: string): string {
    return `https://images.metahub.space/background/medium/${imdbId}/img`;
  }

  function upgradeImdbImage(rawUrl?: string): string {
    const safe = safeImageUrl(rawUrl);
    if (!safe) return '';
    // Converte thumbnails enormes ou pequenos da Amazon/IMDb para pôster leve e nítido (600px)
    return safe.replace(/\._V1_.*\.(jpg|jpeg|png)$/i, '._V1_UX600_.jpg');
  }

  function parseIsoDate(raw: unknown, fallbackYear?: string): string {
    if (typeof raw === 'string' && raw.trim()) {
      const m = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
      if (m) return m[1];
      const y = raw.trim().match(/(\d{4})/);
      if (y) return `${y[1]}-01-01`;
    }
    if (fallbackYear && /^\d{4}/.test(fallbackYear)) {
      return `${fallbackYear.slice(0, 4)}-01-01`;
    }
    return '';
  }

  async function searchTmdb(query: string, tipo: ServerMediaType, apiKey: string): Promise<ServerMediaSearchItem[]> {
    const endpoint = tipo === 'Filme' ? 'movie' : 'tv';
    const url = `https://api.themoviedb.org/3/search/${endpoint}?api_key=${encodeURIComponent(apiKey)}&language=pt-BR&include_adult=false&query=${encodeURIComponent(query)}`;
    const data = await fetchJsonWithTimeout(url);
    const results = Array.isArray(data?.results) ? data.results : [];
    const filtered =
      tipo === 'Anime'
        ? results.filter((r: any) => Array.isArray(r.genre_ids) && r.genre_ids.includes(16))
        : results;
    const list = filtered.length > 0 ? filtered : results;

    return list.slice(0, 12).map((r: any) => {
      const dateStr = String(r.release_date || r.first_air_date || '');
      const title = String(r.title || r.name || '').trim();
      const orig = String(r.original_title || r.original_name || '').trim();
      return {
        source: 'tmdb' as const,
        externalId: String(r.id),
        nome: title,
        tituloOriginal: orig && orig !== title ? orig : undefined,
        tipo,
        ano: dateStr ? dateStr.slice(0, 4) : undefined,
        nota: typeof r.vote_average === 'number' && r.vote_average > 0 ? Number(r.vote_average.toFixed(1)) : undefined,
        poster: r.poster_path ? `https://image.tmdb.org/t/p/w500${r.poster_path}` : '',
        banner: r.backdrop_path ? `https://image.tmdb.org/t/p/w1280${r.backdrop_path}` : undefined,
        resumoCurto: r.overview ? String(r.overview).slice(0, 180) : undefined,
      };
    });
  }

  async function searchCinemeta(query: string, tipo: 'Filme' | 'Série'): Promise<ServerMediaSearchItem[]> {
    const cmType = tipo === 'Filme' ? 'movie' : 'series';
    const url = `https://v3-cinemeta.strem.io/catalog/${cmType}/top/search=${encodeURIComponent(query)}.json`;
    const data = await fetchJsonWithTimeout(url);
    const metas = Array.isArray(data?.metas) ? data.metas : [];
    return metas
      .filter((m: any) => /^tt\d{5,12}$/.test(String(m?.id || '')))
      .slice(0, 12)
      .map((m: any) => {
        const imdbId = String(m.id);
        return {
          source: 'cinemeta' as const,
          externalId: imdbId,
          nome: String(m.name || '').trim(),
          tipo,
          ano: m.releaseInfo ? String(m.releaseInfo).replace(/\s*–\s*$/, '') : undefined,
          poster: safeImageUrl(m.poster) || buildMetahubPoster(imdbId, 'medium'),
          banner: safeImageUrl(m.background) || buildMetahubBanner(imdbId),
        };
      });
  }

  async function searchImdbSuggest(query: string, tipo: 'Filme' | 'Série'): Promise<ServerMediaSearchItem[]> {
    const clean = query.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    if (!clean) return [];
    const first = clean[0];
    const url = `https://v3.sg.media-imdb.com/suggestion/${first}/${encodeURIComponent(clean)}.json`;
    const data = await fetchJsonWithTimeout(url);
    const list = Array.isArray(data?.d) ? data.d : [];
    return list
      .filter((item: any) => {
        if (!/^tt\d{5,12}$/.test(String(item?.id || ''))) return false;
        const q = String(item?.q || '').toLowerCase();
        if (tipo === 'Filme') return q.includes('feature') || q.includes('movie') || q.includes('tv movie') || !q;
        return q.includes('series') || q.includes('mini-series') || q.includes('tv');
      })
      .slice(0, 10)
      .map((item: any) => {
        const imdbId = String(item.id);
        return {
          source: 'cinemeta' as const,
          externalId: imdbId,
          nome: String(item.l || '').trim(),
          tipo,
          ano: item.y ? String(item.y) : undefined,
          poster: upgradeImdbImage(item.i?.imageUrl) || buildMetahubPoster(imdbId, 'medium'),
        };
      });
  }

  async function searchTvMaze(query: string): Promise<ServerMediaSearchItem[]> {
    const url = `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`;
    const data = await fetchJsonWithTimeout(url);
    if (!Array.isArray(data)) return [];
    return data.slice(0, 10).map((entry: any) => {
      const show = entry?.show || {};
      const imdbId = show.externals?.imdb && /^tt\d{5,12}$/.test(show.externals.imdb) ? String(show.externals.imdb) : '';
      return {
        source: (imdbId ? 'cinemeta' : 'tvmaze') as ServerMediaSource,
        externalId: imdbId || String(show.id),
        nome: String(show.name || '').trim(),
        tipo: 'Série' as const,
        ano: show.premiered ? String(show.premiered).slice(0, 4) : undefined,
        genero: translateGenresInstant(show.genres),
        nota: typeof show.rating?.average === 'number' ? Number(show.rating.average.toFixed(1)) : undefined,
        poster: safeImageUrl(show.image?.medium || show.image?.original),
        status: show.status === 'Ended' ? 'Finalizado' : show.status === 'Running' ? 'Em andamento' : undefined,
        resumoCurto: stripHtml(show.summary).slice(0, 180) || undefined,
      };
    });
  }

  async function searchAniList(query: string): Promise<ServerMediaSearchItem[]> {
    const gql = `
      query ($search: String) {
        Page(page: 1, perPage: 12) {
          media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
            id
            title { romaji english native }
            format
            status
            episodes
            averageScore
            genres
            description(asHtml: false)
            startDate { year }
            coverImage { extraLarge large }
            bannerImage
          }
        }
      }
    `;
    const data = await fetchJsonWithTimeout('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: gql, variables: { search: query } }),
    });
    const list = Array.isArray(data?.data?.Page?.media) ? data.data.Page.media : [];
    return list.map((m: any) => {
      const english = String(m.title?.english || '').trim();
      const romaji = String(m.title?.romaji || '').trim();
      const nome = english || romaji || String(m.title?.native || '').trim();
      const orig = romaji && romaji !== nome ? romaji : undefined;
      return {
        source: 'anilist' as const,
        externalId: String(m.id),
        nome,
        tituloOriginal: orig,
        tipo: 'Anime' as const,
        ano: m.startDate?.year ? String(m.startDate.year) : undefined,
        genero: translateGenresInstant(m.genres),
        nota: typeof m.averageScore === 'number' && m.averageScore > 0 ? Number((m.averageScore / 10).toFixed(1)) : undefined,
        poster: safeImageUrl(m.coverImage?.extraLarge || m.coverImage?.large),
        banner: safeImageUrl(m.bannerImage) || undefined,
        totalEpisodios: typeof m.episodes === 'number' && m.episodes > 0 ? m.episodes : undefined,
        status: mapAnimeStatusPt(m.status),
        resumoCurto: stripHtml(m.description).slice(0, 180) || undefined,
      };
    });
  }

  async function searchKitsu(query: string): Promise<ServerMediaSearchItem[]> {
    const url = `https://kitsu.io/api/edge/anime?filter[text]=${encodeURIComponent(query)}&page[limit]=12`;
    const data = await fetchJsonWithTimeout(url);
    const list = Array.isArray(data?.data) ? data.data : [];
    return list.map((item: any) => {
      const a = item?.attributes || {};
      const enTitle = String(a.titles?.en || a.titles?.en_jp || a.canonicalTitle || '').trim();
      const jpTitle = String(a.titles?.en_jp || a.titles?.ja_jp || '').trim();
      const score = a.averageRating ? Number((Number(a.averageRating) / 10).toFixed(1)) : undefined;
      return {
        source: 'kitsu' as const,
        externalId: String(item.id),
        nome: enTitle,
        tituloOriginal: jpTitle && jpTitle !== enTitle ? jpTitle : undefined,
        tipo: 'Anime' as const,
        ano: a.startDate ? String(a.startDate).slice(0, 4) : undefined,
        nota: Number.isFinite(score) ? score : undefined,
        poster: safeImageUrl(a.posterImage?.large || a.posterImage?.medium || a.posterImage?.original),
        banner: safeImageUrl(a.coverImage?.large || a.coverImage?.original) || undefined,
        totalEpisodios: typeof a.episodeCount === 'number' && a.episodeCount > 0 ? a.episodeCount : undefined,
        status: mapAnimeStatusPt(a.status),
        resumoCurto: stripHtml(a.synopsis).slice(0, 180) || undefined,
      };
    });
  }

  function safeYouTubeTrailerUrl(site?: unknown, videoId?: unknown): string | undefined {
    if (String(site || '').toLowerCase() !== 'youtube') return undefined;
    const id = String(videoId || '').trim();
    if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) return undefined;
    return `https://www.youtube.com/watch?v=${id}`;
  }

  async function fetchTmdbDetails(id: string, tipo: ServerMediaType, apiKey: string): Promise<ServerMediaDetails> {
    const isMovie = tipo === 'Filme';
    const endpoint = isMovie ? 'movie' : 'tv';
    const base = await fetchJsonWithTimeout(
      `https://api.themoviedb.org/3/${endpoint}/${encodeURIComponent(id)}?api_key=${encodeURIComponent(apiKey)}&language=pt-BR&append_to_response=credits,videos,watch%2Fproviders`
    );

    const nome = String(base.title || base.name || '').trim();
    const orig = String(base.original_title || base.original_name || '').trim();
    const genero = translateGenresInstant((base.genres || []).map((g: any) => g.name));
    const resumo = String(base.overview || '').trim() || `Sem sinopse disponível para ${nome}.`;
    const lancamento = parseIsoDate(base.release_date || base.first_air_date);
    const termino = isMovie
      ? lancamento
        ? 'Filme'
        : 'Concluído'
      : base.status === 'Ended'
        ? parseIsoDate(base.last_air_date) || 'Finalizado'
        : 'Em andamento';

    const cast = Array.isArray(base.credits?.cast)
      ? base.credits.cast.slice(0, 5).map((c: any) => c.name).filter(Boolean).join(', ')
      : undefined;
    const directorCrew = Array.isArray(base.credits?.crew)
      ? base.credits.crew.filter((c: any) => c.job === 'Director' || c.job === 'Executive Producer').slice(0, 2)
      : [];
    const diretor =
      directorCrew.map((c: any) => c.name).filter(Boolean).join(', ') ||
      (Array.isArray(base.created_by) ? base.created_by.map((c: any) => c.name).slice(0, 2).join(', ') : undefined);

    const duracao = isMovie
      ? base.runtime
        ? `${base.runtime} min`
        : undefined
      : Array.isArray(base.episode_run_time) && base.episode_run_time[0]
        ? `${base.episode_run_time[0]} min/ep`
        : undefined;

    // Provedores de streaming no Brasil (flatrate / grátis)
    const brProviders = base['watch/providers']?.results?.BR;
    const rawProviders = [
      ...(Array.isArray(brProviders?.flatrate) ? brProviders.flatrate : []),
      ...(Array.isArray(brProviders?.free) ? brProviders.free : []),
    ];
    const ondeAssistir = Array.from(
      new Set(
        rawProviders
          .map((p: any) => String(p?.provider_name || '').trim())
          .filter(Boolean)
      )
    ).slice(0, 6);

    // Trailer oficial no YouTube
    const videoList = Array.isArray(base.videos?.results) ? base.videos.results : [];
    const bestTrailer =
      videoList.find((v: any) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
      videoList.find((v: any) => v.site === 'YouTube' && v.type === 'Trailer') ||
      videoList.find((v: any) => v.site === 'YouTube');
    const trailerUrl = safeYouTubeTrailerUrl(bestTrailer?.site, bestTrailer?.key);

    const temporadasDados: Record<string, ServerEpisode[]> = {};
    if (isMovie) {
      temporadasDados['1'] = [{ nome: 'Filme Completo', assistido: false, dataCheck: '' }];
    } else {
      const seasons = (Array.isArray(base.seasons) ? base.seasons : [])
        .filter((s: any) => Number(s.season_number) > 0)
        .slice(0, 20);
      await Promise.allSettled(
        seasons.map(async (s: any) => {
          const sNum = Number(s.season_number);
          const sData = await fetchJsonWithTimeout(
            `https://api.themoviedb.org/3/tv/${encodeURIComponent(id)}/season/${sNum}?api_key=${encodeURIComponent(apiKey)}&language=pt-BR`,
            undefined,
            6000
          );
          if (Array.isArray(sData?.episodes) && sData.episodes.length > 0) {
            temporadasDados[String(sNum)] = sData.episodes.map((ep: any) => ({
              nome: `Episódio ${ep.episode_number}: ${ep.name || 'Sem título'}`,
              assistido: false,
              dataCheck: '',
            }));
          }
        })
      );
      if (Object.keys(temporadasDados).length === 0) {
        temporadasDados['1'] = [{ nome: 'Episódio 1', assistido: false, dataCheck: '' }];
      }
    }

    const normalizedTemps = normalizeSeasonsSequential(temporadasDados);
    return {
      source: 'tmdb',
      externalId: String(id),
      nome,
      tituloOriginal: orig && orig !== nome ? orig : undefined,
      tipo,
      genero: genero || (tipo === 'Filme' ? 'Filme' : tipo === 'Anime' ? 'Anime' : 'Série'),
      resumo: resumo.length > 650 ? `${resumo.slice(0, 647)}...` : resumo,
      lancamento,
      termino,
      temporadas: Object.keys(normalizedTemps).length || 1,
      poster: base.poster_path ? `https://image.tmdb.org/t/p/w500${base.poster_path}` : '',
      banner: base.backdrop_path ? `https://image.tmdb.org/t/p/w1280${base.backdrop_path}` : undefined,
      notaExterna: typeof base.vote_average === 'number' && base.vote_average > 0 ? Number(base.vote_average.toFixed(1)) : undefined,
      duracao,
      diretor: diretor || undefined,
      elenco: cast || undefined,
      ondeAssistir: ondeAssistir.length > 0 ? ondeAssistir : undefined,
      trailerUrl,
      temporadasDados: normalizedTemps,
    };
  }

  async function fetchCinemetaDetails(imdbId: string, tipo: 'Filme' | 'Série'): Promise<ServerMediaDetails> {
    const cmType = tipo === 'Filme' ? 'movie' : 'series';
    const data = await fetchJsonWithTimeout(`https://v3-cinemeta.strem.io/meta/${cmType}/${encodeURIComponent(imdbId)}.json`);
    const meta = data?.meta;
    if (!meta) throw new Error('Título não encontrado no catálogo');

    const nome = String(meta.name || '').trim();
    const genero = translateGenresInstant(meta.genres);
    const rawDesc = stripHtml(meta.description) || '';
    const resumo = rawDesc ? await translateTextToPt(rawDesc.slice(0, 700)) : `Informações de ${nome}.`;

    const lancamento = parseIsoDate(meta.released, String(meta.year || meta.releaseInfo || ''));
    let termino = 'Em andamento';
    if (tipo === 'Filme') {
      termino = meta.year ? `Lançado em ${meta.year}` : 'Filme';
    } else {
      const info = String(meta.releaseInfo || '');
      if (meta.status === 'Ended' || /–\d{4}/.test(info) || /-\d{4}/.test(info)) {
        const endMatch = info.match(/[–-](\d{4})/);
        termino = endMatch ? `Finalizado (${endMatch[1]})` : 'Finalizado';
      }
    }

    const temporadasDados: Record<string, ServerEpisode[]> = {};
    if (tipo === 'Filme') {
      temporadasDados['1'] = [{ nome: 'Filme Completo', assistido: false, dataCheck: '' }];
    } else {
      const videos = Array.isArray(meta.videos) ? meta.videos : [];
      const hasRegularSeasons = videos.some((v: any) => Number(v.season) > 0);
      const filteredVideos = hasRegularSeasons
        ? videos.filter((v: any) => Number(v.season) > 0)
        : videos;

      filteredVideos.sort((a: any, b: any) => {
        const sDiff = Number(a.season || 1) - Number(b.season || 1);
        if (sDiff !== 0) return sDiff;
        return Number(a.episode || a.number || 0) - Number(b.episode || b.number || 0);
      });

      const rawNames = filteredVideos.map((v: any) => String(v.name || v.title || 'Sem título').trim());
      const translatedNames = await translateBatchTitlesToPt(rawNames);

      filteredVideos.forEach((v: any, idx: number) => {
        const sKey = String(Math.max(1, Number(v.season || 1)));
        const epNum = Number(v.episode || v.number || (temporadasDados[sKey]?.length || 0) + 1);
        if (!temporadasDados[sKey]) temporadasDados[sKey] = [];
        temporadasDados[sKey].push({
          nome: `Episódio ${epNum}: ${translatedNames[idx] || rawNames[idx] || 'Sem título'}`,
          assistido: false,
          dataCheck: '',
        });
      });

      if (Object.keys(temporadasDados).length === 0) {
        temporadasDados['1'] = [{ nome: 'Episódio 1', assistido: false, dataCheck: '' }];
      }
    }

    const normalizedTemps = normalizeSeasonsSequential(temporadasDados);
    const imdbRating = meta.imdbRating ? Number(meta.imdbRating) : NaN;
    const poster = buildMetahubPoster(imdbId, 'large') || safeImageUrl(meta.poster);
    const banner = safeImageUrl(meta.background) || buildMetahubBanner(imdbId);
    const diretor = Array.isArray(meta.director) ? meta.director.slice(0, 2).join(', ') : undefined;
    const elenco = Array.isArray(meta.cast) ? meta.cast.slice(0, 5).join(', ') : undefined;

    return {
      source: 'cinemeta',
      externalId: imdbId,
      nome,
      tipo,
      genero: genero || (tipo === 'Filme' ? 'Filme' : 'Série'),
      resumo: resumo.length > 650 ? `${resumo.slice(0, 647)}...` : resumo,
      lancamento,
      termino,
      temporadas: Object.keys(normalizedTemps).length || 1,
      poster,
      banner,
      notaExterna: Number.isFinite(imdbRating) && imdbRating > 0 ? Number(imdbRating.toFixed(1)) : undefined,
      duracao: meta.runtime ? String(meta.runtime) : undefined,
      diretor: diretor || undefined,
      elenco: elenco || undefined,
      temporadasDados: normalizedTemps,
    };
  }

  async function fetchTvMazeDetails(id: string): Promise<ServerMediaDetails> {
    const show = await fetchJsonWithTimeout(`https://api.tvmaze.com/shows/${encodeURIComponent(id)}?embed=episodes`);
    const nome = String(show.name || '').trim();
    const genero = translateGenresInstant(show.genres);
    const rawDesc = stripHtml(show.summary);
    const resumo = rawDesc ? await translateTextToPt(rawDesc.slice(0, 700)) : `Informações de ${nome}.`;

    const rawMap: Record<string, ServerEpisode[]> = {};
    const eps = Array.isArray(show._embedded?.episodes) ? show._embedded.episodes : [];
    const rawNames = eps.map((ep: any) => String(ep.name || 'Sem título').trim());
    const translatedNames = await translateBatchTitlesToPt(rawNames);

    eps.forEach((ep: any, idx: number) => {
      const sKey = String(Math.max(1, Number(ep.season || 1)));
      if (!rawMap[sKey]) rawMap[sKey] = [];
      rawMap[sKey].push({
        nome: `Episódio ${ep.number || rawMap[sKey].length + 1}: ${translatedNames[idx] || rawNames[idx]}`,
        assistido: false,
        dataCheck: '',
      });
    });

    if (Object.keys(rawMap).length === 0) {
      rawMap['1'] = [{ nome: 'Episódio 1', assistido: false, dataCheck: '' }];
    }
    const normalizedTemps = normalizeSeasonsSequential(rawMap);
    const nota = typeof show.rating?.average === 'number' ? Number(show.rating.average.toFixed(1)) : undefined;

    return {
      source: 'tvmaze',
      externalId: String(show.id),
      nome,
      tipo: 'Série',
      genero: genero || 'Série',
      resumo: resumo.length > 650 ? `${resumo.slice(0, 647)}...` : resumo,
      lancamento: parseIsoDate(show.premiered),
      termino: show.ended ? parseIsoDate(show.ended) : mapAnimeStatusPt(show.status),
      temporadas: Object.keys(normalizedTemps).length || 1,
      poster: safeImageUrl(show.image?.original || show.image?.medium),
      notaExterna: nota,
      duracao: show.averageRuntime ? `${show.averageRuntime} min/ep` : undefined,
      temporadasDados: normalizedTemps,
    };
  }

  async function fetchKitsuEpisodeTitlesBySearch(title: string, expectedCount: number): Promise<string[]> {
    try {
      const search = await fetchJsonWithTimeout(
        `https://kitsu.io/api/edge/anime?filter[text]=${encodeURIComponent(title)}&page[limit]=1`,
        undefined,
        4000
      );
      const kitsuId = search?.data?.[0]?.id;
      if (!kitsuId) return [];
      const limit = Math.min(20, Math.max(1, expectedCount || 20));
      const all: string[] = [];
      let offset = 0;
      const maxPages = Math.min(5, Math.ceil((expectedCount || 20) / 20));
      for (let p = 0; p < maxPages; p++) {
        const epData = await fetchJsonWithTimeout(
          `https://kitsu.io/api/edge/anime/${encodeURIComponent(String(kitsuId))}/episodes?page[limit]=${limit}&page[offset]=${offset}&sort=number`,
          undefined,
          4000
        );
        const rows = Array.isArray(epData?.data) ? epData.data : [];
        if (rows.length === 0) break;
        rows.forEach((r: any) => {
          const epTitle = String(r.attributes?.titles?.en || r.attributes?.canonicalTitle || '').trim();
          all.push(epTitle);
        });
        if (rows.length < 20) break;
        offset += 20;
      }
      return all;
    } catch {
      return [];
    }
  }

  async function fetchAniListNode(aniId: number): Promise<any | null> {
    const gql = `
      query ($id: Int) {
        Media(id: $id, type: ANIME) {
          id
          title { romaji english native }
          description(asHtml: false)
          episodes
          duration
          averageScore
          status
          format
          genres
          startDate { year month day }
          endDate { year month day }
          coverImage { extraLarge large }
          bannerImage
          trailer { id site }
          studios(isMain: true) { nodes { name } }
          relations {
            edges {
              relationType
              node {
                id
                type
                format
                status
                episodes
                title { romaji english }
              }
            }
          }
        }
      }
    `;
    try {
      const data = await fetchJsonWithTimeout(
        'https://graphql.anilist.co',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: gql, variables: { id: aniId } }),
        },
        6000
      );
      return data?.data?.Media || null;
    } catch {
      return null;
    }
  }

  async function fetchAniListDetails(id: string): Promise<ServerMediaDetails> {
    const m = await fetchAniListNode(Number(id));
    if (!m) throw new Error('Anime não encontrado na AniList');

    const english = String(m.title?.english || '').trim();
    const romaji = String(m.title?.romaji || '').trim();
    const nome = english || romaji || String(m.title?.native || '').trim();
    const orig = romaji && romaji !== nome ? romaji : undefined;

    // Encadeia automaticamente temporadas seguintes (SEQUEL) de TV/ONA/TV_SHORT (até 6 temporadas)
    const seasonNodes: Array<{ id: number; episodes: number; title: string }> = [
      { id: Number(m.id), episodes: Number(m.episodes || 0), title: english || romaji },
    ];
    const visitedIds = new Set<number>([Number(m.id)]);
    let currentEdges: any[] = Array.isArray(m.relations?.edges) ? m.relations.edges : [];
    const allowedFormats = new Set(['TV', 'ONA', 'TV_SHORT']);

    for (let step = 0; step < 5; step++) {
      const sequelEdge = currentEdges.find(
        (e: any) =>
          e?.relationType === 'SEQUEL' &&
          e?.node?.type === 'ANIME' &&
          allowedFormats.has(String(e.node.format || '')) &&
          !visitedIds.has(Number(e.node.id)) &&
          Number(e.node.episodes || 0) > 0
      );
      if (!sequelEdge) break;
      const nextId = Number(sequelEdge.node.id);
      visitedIds.add(nextId);
      const nextMedia = await fetchAniListNode(nextId);
      if (!nextMedia) break;
      seasonNodes.push({
        id: nextId,
        episodes: Number(nextMedia.episodes || 0),
        title: String(nextMedia.title?.english || nextMedia.title?.romaji || '').trim(),
      });
      currentEdges = Array.isArray(nextMedia.relations?.edges) ? nextMedia.relations.edges : [];
    }

    const rawDesc = stripHtml(m.description);
    const totalEpsFirst = Number(m.episodes || 0);
    const [resumoPt, kitsuFirstTitles] = await Promise.all([
      rawDesc ? translateTextToPt(rawDesc.slice(0, 700)) : Promise.resolve(`Informações de ${nome}.`),
      totalEpsFirst > 0 && totalEpsFirst <= 80 && seasonNodes.length === 1
        ? fetchKitsuEpisodeTitlesBySearch(english || romaji, totalEpsFirst)
        : Promise.resolve([] as string[]),
    ]);

    const translatedFirstTitles =
      kitsuFirstTitles.length > 0 ? await translateBatchTitlesToPt(kitsuFirstTitles) : [];

    const temporadasDados: Record<string, ServerEpisode[]> = {};
    seasonNodes.forEach((sNode, sIdx) => {
      const tempKey = String(sIdx + 1);
      const count = sNode.episodes > 0 ? sNode.episodes : 1;
      const eps: ServerEpisode[] = [];
      for (let i = 1; i <= count; i++) {
        const epTitle = sIdx === 0 ? translatedFirstTitles[i - 1] || kitsuFirstTitles[i - 1] || '' : '';
        eps.push({
          nome: epTitle ? `Episódio ${i}: ${epTitle}` : `Episódio ${i}`,
          assistido: false,
          dataCheck: '',
        });
      }
      temporadasDados[tempKey] = eps;
    });

    let lancamento = '';
    if (m.startDate?.year) {
      lancamento = `${m.startDate.year}-${String(m.startDate.month || 1).padStart(2, '0')}-${String(m.startDate.day || 1).padStart(2, '0')}`;
    }

    const studio = Array.isArray(m.studios?.nodes)
      ? m.studios.nodes.map((s: any) => s.name).filter(Boolean).slice(0, 2).join(', ')
      : undefined;

    const trailerUrl = safeYouTubeTrailerUrl(m.trailer?.site, m.trailer?.id);

    return {
      source: 'anilist',
      externalId: String(m.id),
      nome,
      tituloOriginal: orig,
      tipo: 'Anime',
      genero: translateGenresInstant(m.genres) || 'Anime',
      resumo: resumoPt.length > 650 ? `${resumoPt.slice(0, 647)}...` : resumoPt,
      lancamento,
      termino:
        m.status === 'FINISHED' && m.endDate?.year
          ? `${m.endDate.year}-${String(m.endDate.month || 1).padStart(2, '0')}-${String(m.endDate.day || 1).padStart(2, '0')}`
          : mapAnimeStatusPt(m.status),
      temporadas: Object.keys(temporadasDados).length || 1,
      poster: safeImageUrl(m.coverImage?.extraLarge || m.coverImage?.large),
      banner: safeImageUrl(m.bannerImage) || undefined,
      notaExterna: typeof m.averageScore === 'number' && m.averageScore > 0 ? Number((m.averageScore / 10).toFixed(1)) : undefined,
      duracao: m.duration ? `${m.duration} min/ep` : undefined,
      diretor: studio || undefined,
      trailerUrl,
      temporadasDados,
    };
  }

  async function fetchKitsuDetails(id: string): Promise<ServerMediaDetails> {
    const [detailData, epData] = await Promise.all([
      fetchJsonWithTimeout(`https://kitsu.io/api/edge/anime/${encodeURIComponent(id)}`),
      fetchJsonWithTimeout(`https://kitsu.io/api/edge/anime/${encodeURIComponent(id)}/episodes?page[limit]=20&sort=number`).catch(() => ({ data: [] })),
    ]);
    const a = detailData?.data?.attributes;
    if (!a) throw new Error('Anime não encontrado no Kitsu');
    const enTitle = String(a.titles?.en || a.titles?.en_jp || a.canonicalTitle || '').trim();
    const jpTitle = String(a.titles?.en_jp || a.titles?.ja_jp || '').trim();
    const rawDesc = stripHtml(a.synopsis);
    const resumo = rawDesc ? await translateTextToPt(rawDesc.slice(0, 700)) : `Informações de ${enTitle}.`;

    const epRows = Array.isArray(epData?.data) ? epData.data : [];
    const rawEpTitles = epRows.map((r: any) => String(r.attributes?.titles?.en || r.attributes?.canonicalTitle || '').trim());
    const trEpTitles = rawEpTitles.length > 0 ? await translateBatchTitlesToPt(rawEpTitles) : [];
    const count = Number(a.episodeCount || 0) || Math.max(1, epRows.length);
    const eps: ServerEpisode[] = [];
    for (let i = 1; i <= count; i++) {
      const t = trEpTitles[i - 1] || rawEpTitles[i - 1] || '';
      eps.push({ nome: t ? `Episódio ${i}: ${t}` : `Episódio ${i}`, assistido: false, dataCheck: '' });
    }
    const score = a.averageRating ? Number((Number(a.averageRating) / 10).toFixed(1)) : undefined;

    return {
      source: 'kitsu',
      externalId: String(id),
      nome: enTitle,
      tituloOriginal: jpTitle && jpTitle !== enTitle ? jpTitle : undefined,
      tipo: 'Anime',
      genero: 'Anime',
      resumo: resumo.length > 650 ? `${resumo.slice(0, 647)}...` : resumo,
      lancamento: parseIsoDate(a.startDate),
      termino: a.endDate ? parseIsoDate(a.endDate) : mapAnimeStatusPt(a.status),
      temporadas: 1,
      poster: safeImageUrl(a.posterImage?.large || a.posterImage?.medium || a.posterImage?.original),
      banner: safeImageUrl(a.coverImage?.large || a.coverImage?.original) || undefined,
      notaExterna: Number.isFinite(score) ? score : undefined,
      duracao: a.episodeLength ? `${a.episodeLength} min/ep` : undefined,
      temporadasDados: { '1': eps },
    };
  }

  app.get('/api/media/search', async (req: Request, res: Response) => {
    const query = sanitizeText(req.query.q, 100);
    const tipo = normalizeMediaType(req.query.type);
    if (query.length < 2) {
      res.json({ ok: true, provider: 'none', tmdbEnabled: Boolean(process.env.TMDB_API_KEY?.trim()), results: [] });
      return;
    }

    const tmdbKey = (process.env.TMDB_API_KEY || '').trim();
    const cacheKey = `${tipo}|${tmdbKey ? 'tmdb' : 'free'}|${query.toLowerCase()}`;
    const cached = cacheGet(mediaSearchCache, cacheKey);
    if (cached) {
      res.json({ ok: true, tmdbEnabled: Boolean(tmdbKey), results: cached });
      return;
    }

    try {
      let results: ServerMediaSearchItem[] = [];
      let provider = 'none';

      if (tmdbKey) {
        try {
          results = await searchTmdb(query, tipo, tmdbKey);
          provider = 'tmdb';
        } catch {
          results = [];
        }
      }

      if (results.length === 0) {
        if (tipo === 'Anime') {
          try {
            results = await searchAniList(query);
            provider = 'anilist';
          } catch {
            results = await searchKitsu(query);
            provider = 'kitsu';
          }
        } else {
          try {
            results = await searchCinemeta(query, tipo);
            provider = 'cinemeta';
          } catch {
            results = [];
          }
          if (results.length === 0) {
            try {
              results = await searchImdbSuggest(query, tipo);
              provider = 'imdb';
            } catch {
              results = [];
            }
          }
          if (results.length === 0 && tipo === 'Série') {
            results = await searchTvMaze(query);
            provider = 'tvmaze';
          }
        }
      }

      const unique = new Map<string, ServerMediaSearchItem>();
      results.forEach((item) => {
        if (!item.nome) return;
        const k = `${item.source}:${item.externalId}`;
        if (!unique.has(k)) unique.set(k, item);
      });
      const finalResults = Array.from(unique.values());
      cacheSet(mediaSearchCache, cacheKey, finalResults, 30 * 60 * 1000);
      res.json({ ok: true, provider, tmdbEnabled: Boolean(tmdbKey), results: finalResults });
    } catch (err) {
      console.error('Erro na busca de mídia:', err instanceof Error ? err.message : err);
      res.status(502).json({
        ok: false,
        error: 'Não foi possível consultar os catálogos no momento.',
        results: [],
      });
    }
  });

  app.get('/api/media/details', async (req: Request, res: Response) => {
    const source = normalizeMediaSource(req.query.source);
    const id = sanitizeText(req.query.id, 40);
    const tipo = normalizeMediaType(req.query.type);

    if (!source || !isValidExternalId(source, id)) {
      res.status(400).json({ ok: false, error: 'Parâmetros de fonte ou identificador inválidos.' });
      return;
    }

    const cacheKey = `${source}|${tipo}|${id}`;
    const cached = cacheGet(mediaDetailsCache, cacheKey);
    if (cached) {
      res.json({ ok: true, data: cached });
      return;
    }

    try {
      const tmdbKey = (process.env.TMDB_API_KEY || '').trim();
      let details: ServerMediaDetails;

      if (source === 'tmdb') {
        if (!tmdbKey) {
          res.status(400).json({ ok: false, error: 'Fonte TMDB indisponível sem chave no servidor.' });
          return;
        }
        details = await fetchTmdbDetails(id, tipo, tmdbKey);
      } else if (source === 'cinemeta') {
        details = await fetchCinemetaDetails(id, tipo === 'Anime' ? 'Série' : tipo);
        if (tipo === 'Anime') details.tipo = 'Anime';
      } else if (source === 'anilist') {
        details = await fetchAniListDetails(id);
      } else if (source === 'kitsu') {
        details = await fetchKitsuDetails(id);
      } else {
        details = await fetchTvMazeDetails(id);
      }

      cacheSet(mediaDetailsCache, cacheKey, details, 6 * 60 * 60 * 1000);
      res.json({ ok: true, data: details });
    } catch (err) {
      console.error('Erro ao obter detalhes de mídia:', err instanceof Error ? err.message : err);
      res.status(502).json({
        ok: false,
        error: 'Não foi possível carregar os detalhes completos deste título.',
      });
    }
  });

  const isBundledServer = path.basename(__filename) === 'server.mjs' || path.basename(__filename) === 'server.js';
  const isProdMode =
    process.env.NODE_ENV === 'production' ||
    process.env.RENDER === 'true' ||
    isBundledServer;

  if (!isProdMode) {
    if (!process.env.DISABLE_HMR) {
      process.env.DISABLE_HMR = 'true';
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      plugins: [
        {
          name: 'disable-hmr-ws-client',
          transform(code, id) {
            if (
              process.env.DISABLE_HMR === 'true' &&
              id.includes('vite/dist/client/client.mjs')
            ) {
              let next = code;
              let changed = false;
              if (next.includes('transport.connect(createHMRHandler(handleMessage));')) {
                next = next.replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR WebSocket disabled in preview */'
                );
                changed = true;
              }
              if (next.includes('this.transport.send(payload)')) {
                next = next.replace(
                  'this.transport.send(payload)',
                  'Promise.resolve()'
                );
                changed = true;
              }
              if (changed) {
                return { code: next, map: null };
              }
            }
            return null;
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
