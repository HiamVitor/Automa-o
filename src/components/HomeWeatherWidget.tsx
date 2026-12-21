import React, { useCallback, useEffect, useState } from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  Sun,
  Wind,
  AlertTriangle,
  X,
} from 'lucide-react';
import type { WeatherConfig } from '../types';

interface HomeWeatherWidgetProps {
  config: WeatherConfig | null;
  onSaveConfig: (next: WeatherConfig) => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

interface ForecastData {
  currentTemp: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  rainProbNow: number;
  daily: {
    date: string;
    label: string;
    max: number;
    min: number;
    rainProb: number;
    code: number;
  }[];
  updatedAt: string;
}

interface GeoResult {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

const DEFAULT_CITY: WeatherConfig = {
  city: 'Criciúma',
  region: 'SC',
  latitude: -28.6775,
  longitude: -49.3697,
};

function describeWeatherCode(code: number): { label: string; kind: 'sun' | 'partly' | 'cloud' | 'rain' | 'drizzle' | 'storm' } {
  if (code === 0) return { label: 'Céu limpo', kind: 'sun' };
  if (code === 1 || code === 2) return { label: 'Parcialmente nublado', kind: 'partly' };
  if (code === 3 || code === 45 || code === 48) return { label: 'Nublado', kind: 'cloud' };
  if ((code >= 51 && code <= 57)) return { label: 'Garoa', kind: 'drizzle' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: 'Chuva', kind: 'rain' };
  if (code >= 95) return { label: 'Trovoada', kind: 'storm' };
  return { label: 'Tempo instável', kind: 'cloud' };
}

function renderWeatherIcon(kind: ReturnType<typeof describeWeatherCode>['kind'], cls = 'w-5 h-5') {
  switch (kind) {
    case 'sun':
      return <Sun className={`${cls} text-amber-400`} />;
    case 'partly':
      return <CloudSun className={`${cls} text-amber-300`} />;
    case 'drizzle':
      return <CloudDrizzle className={`${cls} text-sky-400`} />;
    case 'rain':
      return <CloudRain className={`${cls} text-blue-400`} />;
    case 'storm':
      return <CloudLightning className={`${cls} text-purple-400`} />;
    default:
      return <Cloud className={`${cls} text-slate-300`} />;
  }
}

function formatDayShort(isoDate: string, idx: number): string {
  if (idx === 0) return 'Hoje';
  if (idx === 1) return 'Amanhã';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
}

export const HomeWeatherWidget: React.FC<HomeWeatherWidgetProps> = ({
  config,
  onSaveConfig,
  onNotify,
}) => {
  const activeConfig = config || DEFAULT_CITY;
  const [forecast, setForecast] = useState<ForecastData | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pickingCity, setPickingCity] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<GeoResult[]>([]);
  const [searchingCity, setSearchingCity] = useState(false);

  const loadWeather = useCallback(async (target: WeatherConfig) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
        target.latitude
      )}&longitude=${encodeURIComponent(
        target.longitude
      )}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=4`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('Falha ao obter clima');
      const data = await resp.json();
      const cur = data?.current;
      const daily = data?.daily;
      if (!cur || !daily) throw new Error('Dados incompletos');

      const dailyList = (daily.time as string[]).slice(0, 3).map((d, idx) => ({
        date: d,
        label: formatDayShort(d, idx),
        max: Math.round(Number(daily.temperature_2m_max?.[idx] ?? 0)),
        min: Math.round(Number(daily.temperature_2m_min?.[idx] ?? 0)),
        rainProb: Math.round(Number(daily.precipitation_probability_max?.[idx] ?? 0)),
        code: Number(daily.weather_code?.[idx] ?? 0),
      }));

      setForecast({
        currentTemp: Math.round(Number(cur.temperature_2m ?? 0)),
        feelsLike: Math.round(Number(cur.apparent_temperature ?? 0)),
        humidity: Math.round(Number(cur.relative_humidity_2m ?? 0)),
        windSpeed: Math.round(Number(cur.wind_speed_10m ?? 0)),
        weatherCode: Number(cur.weather_code ?? 0),
        rainProbNow: dailyList[0]?.rainProb ?? 0,
        daily: dailyList,
        updatedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      });
    } catch {
      setErrorMsg('Não foi possível atualizar a previsão agora.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWeather(activeConfig);
  }, [activeConfig.latitude, activeConfig.longitude, loadWeather]);

  const handleSearchCity = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = cityQuery.trim();
    if (q.length < 2) return;
    setSearchingCity(true);
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        q
      )}&count=6&language=pt&format=json`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('erro');
      const data = await resp.json();
      setCityResults(Array.isArray(data?.results) ? data.results : []);
    } catch {
      onNotify('Não foi possível buscar a cidade agora.', 'error');
    } finally {
      setSearchingCity(false);
    }
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      onNotify('Geolocalização não suportada neste navegador.', 'info');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onSaveConfig({
          city: 'Minha Localização',
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
        });
        setPickingCity(false);
        onNotify('Localização atualizada!', 'success');
      },
      () => {
        onNotify('Permissão de localização negada. Busque a cidade pelo nome.', 'info');
      },
      { timeout: 8000 }
    );
  };

  const currentInfo = forecast ? describeWeatherCode(forecast.weatherCode) : null;

  const quickAlert = (() => {
    if (!forecast) return null;
    if (forecast.weatherCode >= 95) {
      return {
        tone: 'bg-purple-500/15 border-purple-500/30 text-purple-200',
        text: 'Alerta de trovoada: feche janelas, recolha roupas e desconecte eletrônicos sensíveis.',
      };
    }
    if (forecast.rainProbNow >= 60 || forecast.weatherCode >= 61) {
      return {
        tone: 'bg-sky-500/15 border-sky-500/30 text-sky-200',
        text: `Alta chance de chuva (${forecast.rainProbNow}%): lembre de recolher roupa do varal e fechar janelas.`,
      };
    }
    if (forecast.currentTemp >= 31 && forecast.rainProbNow < 30) {
      return {
        tone: 'bg-amber-500/15 border-amber-500/30 text-amber-200',
        text: 'Dia quente e seco: ótimo para regar as plantas no fim da tarde e manter a hidratação.',
      };
    }
    if (forecast.windSpeed >= 30) {
      return {
        tone: 'bg-cyan-500/15 border-cyan-500/30 text-cyan-200',
        text: `Vento forte (${forecast.windSpeed} km/h): prenda itens soltos na varanda ou quintal.`,
      };
    }
    return {
      tone: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200',
      text: 'Tempo estável hoje — ótimo para estender roupas e ventilar a casa.',
    };
  })();

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400 shrink-0">
            {currentInfo ? renderWeatherIcon(currentInfo.kind, 'w-5 h-5') : <CloudSun className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-white truncate">Previsão do Tempo</h3>
            <button
              type="button"
              onClick={() => setPickingCity((p) => !p)}
              className="text-xs text-slate-400 hover:text-sky-400 inline-flex items-center gap-1 transition cursor-pointer"
              title="Trocar cidade"
            >
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {activeConfig.city}
                {activeConfig.region ? `, ${activeConfig.region}` : ''}
              </span>
              <span className="text-sky-400/90 font-semibold ml-0.5">(trocar)</span>
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadWeather(activeConfig)}
          disabled={loading}
          className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:bg-slate-800 text-slate-300 transition cursor-pointer shrink-0"
          title="Atualizar previsão"
          aria-label="Atualizar previsão"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {pickingCity && (
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">Escolher cidade</span>
            <button
              type="button"
              onClick={() => setPickingCity(false)}
              className="text-slate-500 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <form onSubmit={(e) => void handleSearchCity(e)} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="Ex: Florianópolis, São Paulo..."
                className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <button
              type="submit"
              disabled={searchingCity}
              className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
            >
              {searchingCity ? '...' : 'Buscar'}
            </button>
          </form>
          <button
            type="button"
            onClick={handleUseLocation}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 bg-sky-500/10 border border-sky-500/20 rounded-lg py-1.5 cursor-pointer"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>Usar minha localização atual</span>
          </button>
          {cityResults.length > 0 && (
            <div className="max-h-36 overflow-y-auto space-y-1">
              {cityResults.map((res, idx) => (
                <button
                  key={`${res.name}-${res.latitude}-${idx}`}
                  type="button"
                  onClick={() => {
                    onSaveConfig({
                      city: res.name,
                      region: res.admin1 || res.country,
                      latitude: res.latitude,
                      longitude: res.longitude,
                    });
                    setPickingCity(false);
                    setCityResults([]);
                    setCityQuery('');
                    onNotify(`Previsão ajustada para ${res.name}.`, 'success');
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-800 text-xs text-slate-200 transition cursor-pointer"
                >
                  {res.name}
                  {res.admin1 ? ` · ${res.admin1}` : ''}
                  {res.country ? ` (${res.country})` : ''}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {errorMsg && !forecast ? (
        <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-3 text-xs text-slate-400">
          {errorMsg}
        </div>
      ) : forecast && currentInfo ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-950 border border-slate-800 rounded-xl p-3.5">
            <div className="flex items-center gap-3">
              {renderWeatherIcon(currentInfo.kind, 'w-10 h-10')}
              <div>
                <div className="text-3xl font-extrabold text-white tabular-nums leading-none">
                  {forecast.currentTemp}°C
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {currentInfo.label} · Sensação {forecast.feelsLike}°C
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1" title="Chance de chuva hoje">
                <CloudRain className="w-3.5 h-3.5 text-sky-400" />
                {forecast.rainProbNow}%
              </span>
              <span className="inline-flex items-center gap-1" title="Umidade">
                <Droplets className="w-3.5 h-3.5 text-cyan-400" />
                {forecast.humidity}%
              </span>
              <span className="inline-flex items-center gap-1" title="Vento">
                <Wind className="w-3.5 h-3.5 text-slate-400" />
                {forecast.windSpeed} km/h
              </span>
            </div>
          </div>

          {quickAlert && (
            <div className={`border rounded-xl px-3 py-2 text-xs flex items-start gap-2 ${quickAlert.tone}`}>
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{quickAlert.text}</span>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            {forecast.daily.map((d) => {
              const info = describeWeatherCode(d.code);
              return (
                <div
                  key={d.date}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-center space-y-1"
                >
                  <p className="text-[11px] font-semibold text-slate-400 capitalize">{d.label}</p>
                  <div className="flex justify-center">{renderWeatherIcon(info.kind, 'w-4 h-4')}</div>
                  <p className="text-xs font-bold text-white tabular-nums">
                    {d.max}° <span className="text-slate-500 font-normal">/ {d.min}°</span>
                  </p>
                  <p className="text-[10px] text-sky-400 tabular-nums">{d.rainProb}% chuva</p>
                </div>
              );
            })}
          </div>
          <p className="text-[10px] text-slate-500 text-right">
            Atualizado às {forecast.updatedAt} · Open-Meteo
          </p>
        </>
      ) : (
        <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-6 text-center text-xs text-slate-400">
          Carregando previsão do tempo...
        </div>
      )}
    </div>
  );
};
