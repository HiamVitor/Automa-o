import type { HealthData } from '../types';

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DAYS_OF_WEEK = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] as const;

export function createDefaultSaudeData(): HealthData {
  const today = todayIso();
  return {
    pesoAtual: 78,
    pesoInicial: 80,
    pesoMeta: 74,
    alturaCm: 175,
    idade: 30,
    metaPassos: 8000,
    metaCalorias: 500,
    metaSonoMinutos: 450,
    metaAguaMl: 2500,
    tamanhoCopoMl: 250,
    metaCaloriasIngeridas: 2100,
    relogioNome: 'Smartwatch',
    pesoHistorico: [
      {
        id: 1,
        data: today,
        peso: 78,
        nota: 'Registro inicial',
      },
    ],
    medidasHistorico: [
      {
        id: 1,
        data: today,
        pesoKg: 78,
        cinturaCm: 84,
        bracoCm: 34,
        pernaCm: 56,
        gorduraPct: 19.5,
        nota: 'Medida inicial',
      },
    ],
    nutricaoHistorico: [
      {
        data: today,
        aguaMl: 750,
        refeicoes: [],
      },
    ],
    exercicios: [
      {
        id: 1,
        nome: 'Caminhada ou Esteira',
        grupo: 'cardio',
        seriesReps: '30 min',
        carga: 'Ritmo moderado',
        diasSemana: ['Seg', 'Qua', 'Sex'],
        observacoes: 'Manter batimentos na zona aeróbica',
        concluido: false,
      },
      {
        id: 2,
        nome: 'Agachamento Livre',
        grupo: 'musculacao',
        seriesReps: '3x12',
        carga: 'Peso corporal',
        diasSemana: ['Seg', 'Qui'],
        observacoes: 'Descanso de 60s entre séries',
        concluido: false,
      },
      {
        id: 3,
        nome: 'Flexão de Braços / Supino',
        grupo: 'musculacao',
        seriesReps: '3x10',
        carga: 'Moderada',
        diasSemana: ['Ter', 'Sex'],
        concluido: false,
      },
      {
        id: 4,
        nome: 'Prancha Abdominal',
        grupo: 'core',
        seriesReps: '3x45s',
        carga: 'Peso corporal',
        diasSemana: ['Seg', 'Qua', 'Sex'],
        concluido: false,
      },
      {
        id: 5,
        nome: 'Alongamento e Mobilidade',
        grupo: 'mobilidade',
        seriesReps: '10 min',
        carga: 'Leve',
        diasSemana: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
        observacoes: 'Coluna, quadris e ombros',
        concluido: false,
      },
    ],
    esportes: [
      {
        id: 1,
        esporte: 'Corrida / Caminhada ao Ar Livre',
        diasSemana: ['Ter', 'Qui', 'Sáb'],
        horario: '07:00',
        duracaoMin: 45,
        local: 'Parque / Rua',
        intensidade: 'moderada',
        observacoes: 'Levar garrafa de água e acompanhar ritmo no relógio',
      },
      {
        id: 2,
        esporte: 'Futebol Society',
        diasSemana: ['Qua'],
        horario: '20:00',
        duracaoMin: 60,
        local: 'Quadra',
        intensidade: 'alta',
        observacoes: 'Aquecer 10 min antes da partida',
      },
    ],
    smartwatchLogs: [
      {
        id: 1,
        data: today,
        relogioModelo: 'Smartwatch',
        batimentosMedio: 74,
        batimentosRepouso: 62,
        passos: 6420,
        caloriasPerdidas: 380,
        sonoMinutos: 430,
        observacoes: 'Leitura do dia',
      },
    ],
  };
}
