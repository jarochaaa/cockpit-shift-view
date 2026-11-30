import type { StoreRow } from './monitoring';

/**
 * History (mock, deterministic). Not a real service: every number comes from the same seeded generator, so the
 * prototype shows the same history on every visit. Source (SMC history store or Looker) to confirm with Data.
 */
const rand = (seed: string) => {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};

export type HistRange = '7d' | '30d' | '60d';
export const HIST_RANGES: HistRange[] = ['7d', '30d', '60d'];
export const histDays = (r: HistRange) => (r === '7d' ? 7 : r === '30d' ? 30 : 60);
/** 7 d shows the weekly average; 30 d and 60 d show the monthly average (30 days). */
export const histPeriod = (r: HistRange): 'week' | 'month' => (r === '7d' ? 'week' : 'month');
/** Days that make one averaging period of the range. */
export const histPeriodDays = (r: HistRange) => (r === '7d' ? 7 : 30);

export interface HistValue {
  v: number;
  prev: number;
  /** Relative change versus the previous period of the same length, in %. */
  delta: number;
}
/** Average of a KPI over the range and over the previous period of the same length (mock: a small deterministic drift around today's value). */
export function histValue(key: string, now: number, range: HistRange): HistValue {
  const v = now * (1 + (rand(`${key}${range}avg`) - 0.5) * 0.12);
  const prev = v * (1 + (rand(`${key}${range}prev`) - 0.5) * 0.12);
  return { v, prev, delta: ((v - prev) / prev) * 100 };
}

// ---- Trend per KPI --------------------------------------------------------------------------------------------------
export type TrendKey = 'picking' | 'assign' | 'prep' | 'late' | 'nsfr';
export const TREND_KEYS: TrendKey[] = ['picking', 'assign', 'prep', 'late', 'nsfr'];
/** Mon..Sun pressure: Fridays and weekends are busier. */
const WEEKDAY = [0.97, 0.97, 0.98, 1, 1.06, 1.08, 1.0];
/** Day 0 of the series is a Monday, so weekday = day index modulo 7. */
const dayValue = (key: string, base: number, i: number, series: 'cur' | 'prev') => base * (series === 'prev' ? 1.02 : 1) * WEEKDAY[i % 7] * (1 + (rand(`${key}${series}${i}`) - 0.5) * 0.1 + (series === 'cur' ? (i / 600) * (rand(`${key}drift`) - 0.45) : 0));

export interface Trend {
  cur: number[];
  prev: number[];
  /** One average per full week of the current period. */
  weekly: number[];
  /** One average per 30 day block of the current period. */
  monthly: number[];
  avg: number;
  prevAvg: number;
  delta: number;
}
const mean = (a: number[]) => a.reduce((n, v) => n + v, 0) / Math.max(1, a.length);
const chunks = (a: number[], n: number) => Array.from({ length: Math.floor(a.length / n) }, (_, i) => mean(a.slice(i * n, i * n + n)));
export function trend(key: string, base: number, days: 30 | 60): Trend {
  const cur = Array.from({ length: days }, (_, i) => dayValue(key, base, i, 'cur'));
  const prev = Array.from({ length: days }, (_, i) => dayValue(key, base, i, 'prev'));
  const avg = mean(cur);
  const prevAvg = mean(prev);
  return { cur, prev, weekly: chunks(cur, 7), monthly: chunks(cur, 30), avg, prevAvg, delta: ((avg - prevAvg) / prevAvg) * 100 };
}

// ---- Struggle windows -----------------------------------------------------------------------------------------------
export type StruggleMetric = 'late' | 'assign';
export const HOURS = Array.from({ length: 18 }, (_, i) => i + 6);
/** Share of the day's level reached in each hour, 6 h to 23 h (lunch and evening peaks). */
const HOUR = [0.7, 0.75, 0.82, 0.9, 1.0, 1.08, 1.0, 0.9, 0.85, 0.88, 0.95, 1.05, 1.16, 1.22, 1.14, 1.0, 0.88, 0.76];
const DAY = [0.94, 0.95, 0.97, 1.0, 1.1, 1.14, 1.02];

export interface Heat {
  /** [weekday 0 = Mon][hour index into HOURS] */
  grid: number[][];
  min: number;
  max: number;
}
/** Average of a KPI per hour of the day and weekday over the last 60 days. `base` is the store's (or the scope's) average level. */
export function heatmap(scopeKey: string, metric: StruggleMetric, base: number): Heat {
  const grid = DAY.map((d, di) => HOURS.map((_, hi) => base * d * HOUR[hi] * (1 + (rand(`${scopeKey}${metric}${di}${hi}`) - 0.5) * 0.16)));
  const all = grid.flat();
  return { grid, min: Math.min(...all), max: Math.max(...all) };
}
/** Step 0 to `steps - 1` of a value inside the range of the heatmap. */
export const heatStep = (h: Heat, v: number, steps = 5) => Math.min(steps - 1, Math.floor(((v - h.min) / Math.max(1e-9, h.max - h.min)) * steps));

export interface Window2h {
  day: number;
  from: number;
  to: number;
  v: number;
}
/** The three worst two-hour windows, each on a different weekday so the list reads as a shift plan. */
export function worstWindows(h: Heat, n = 3): Window2h[] {
  const all: Window2h[] = [];
  h.grid.forEach((row, day) => row.slice(0, -1).forEach((v, hi) => all.push({ day, from: HOURS[hi], to: HOURS[hi] + 2, v: (v + row[hi + 1]) / 2 })));
  all.sort((a, b) => b.v - a.v);
  const out: Window2h[] = [];
  for (const w of all) if (!out.some((o) => o.day === w.day) && out.length < n) out.push(w);
  return out;
}

/** Average level of a KPI for one store or for the whole scope. */
export const storeBase = (s: StoreRow, metric: StruggleMetric) => (metric === 'late' ? s.late : s.assign);
