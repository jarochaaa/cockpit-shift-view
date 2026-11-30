import { ALERTS, CRITICAL, SYSTEM_ISSUE, TARGET, aggregate, nextAction } from './monitoring';
import type { StoreRow } from './monitoring';
import { countOf } from './live';
import { vsYesterday } from './metrics';
import type { ContextItem, ContextKind } from './context';

/**
 * Proactive alerts feed (mock). Derived from the same stores the table shows, so a store that is critical in the table
 * is always a "Critical now" row here.
 *  - critical: a metric is already beyond its alert threshold (Late orders above target, Assignment time and Rider waiting (AWT) above their alert thresholds).
 *  - trending: a metric is within the last 15% of its threshold and rising; the row says when it may pass it at the current pace.
 *  - recovered: came back under its threshold (previous days only).
 *  - context: informational, e.g. a campaign in flight (End Vision only).
 */
export type AlertState = 'critical' | 'trending' | 'recovered' | 'context';
export type AlertKpi = 'late' | 'assign' | 'awt' | 'pfr' | 'pfrSystem' | 'campaign';
export type ContextType = 'campaigns' | 'weather' | 'events' | 'cxOpen' | 'cxIdle' | 'cxPicker';

export interface FeedAlert {
  key: string;
  state: AlertState;
  /** 0 = today, 1 = yesterday, 2 = two days ago. */
  day: 0 | 1 | 2;
  kpi: AlertKpi;
  storeId?: string;
  /** Today: minutes since the alert opened. */
  minutesAgo?: number;
  /** Previous days: clock time it opened. */
  at?: string;
  value: number;
  threshold: number;
  counts?: { n: number; d: number };
  unassigned?: number;
  usual?: number;
  /** Trending: minutes until the threshold at the current pace (rounded up to 15). */
  etaMin?: number;
  /** Recovered: hours it stayed above the threshold. */
  hours?: number;
  /** Change versus the same hour yesterday, in pts (Late orders) or min. */
  delta?: number;
  /** Other KPIs of the same store also above their threshold. */
  also?: AlertKpi[];
  stores?: number;
  of?: number;
  context?: ContextType;
  /** Context rows: the forecast item they come from. */
  itemId?: string;
  ctxKind?: ContextKind;
}

const rand = (seed: string) => {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};

/** A metric is "trending" inside this share of its threshold. */
export const TREND_BAND = 0.15;

/** Mock change versus the same hour yesterday. Coherent with the stores list when the KPI is the one it shows. */
function dod(s: StoreRow | null, id: string, kpi: AlertKpi, pressure: number): number {
  if (s) {
    const v = vsYesterday(s);
    if (v.kpi === kpi) return v.delta;
  }
  const spread = kpi === 'late' ? 6 : 2.4;
  return +((rand(`${id}dod${kpi}`) - 0.5 + pressure) * spread).toFixed(1);
}

function eta(value: number, threshold: number, id: string) {
  const perHour = threshold * (0.12 + 0.2 * rand(`${id}rate`));
  return Math.max(15, Math.ceil(((threshold - value) / perHour) * 4) * 15);
}
const rising = (id: string) => rand(`${id}rising`) > 0.3;

interface Eval {
  state: 'critical' | 'trending' | null;
  ratio: number;
}
function evalKpi(value: number, threshold: number, id: string): Eval {
  const ratio = value / threshold;
  if (value > threshold) return { state: 'critical', ratio };
  if (ratio >= 1 - TREND_BAND && rising(id)) return { state: 'trending', ratio };
  return { state: null, ratio };
}

const KPIS = ['late', 'assign', 'awt'] as const;
const thresholdOf = (k: (typeof KPIS)[number]) => (k === 'late' ? TARGET.late : k === 'assign' ? CRITICAL.assign : CRITICAL.awt);
const valueOf = (s: Pick<StoreRow, 'late' | 'assign' | 'awt'>, k: (typeof KPIS)[number]) => s[k];

const minutesFor = (id: string) => {
  const known: Record<string, number> = { 'st-07': 4, 'st-12': 12, 'st-11': 14, country: 6 };
  return known[id] ?? 8 + Math.floor(rand(`${id}ago`) * 100);
};
const isCritical = (s: StoreRow) => ['borrow', 'riders', 'escalate', 'jira'].includes(nextAction(s));

export function buildFeed(scoped: StoreRow[], country: string): FeedAlert[] {
  const out: FeedAlert[] = [];
  const C = aggregate(scoped);
  const orders = C.orders;

  // Country level: one row per KPI that is critical or trending for the stores in scope.
  KPIS.forEach((k) => {
    const id = `${country}-${k}`;
    const e = evalKpi(valueOf(C, k), thresholdOf(k), id);
    if (!e.state) return;
    out.push({ key: `country-${k}`, state: e.state, day: 0, kpi: k, minutesAgo: minutesFor(k === 'late' ? 'country' : id), value: valueOf(C, k), threshold: thresholdOf(k), counts: k === 'late' ? { n: countOf(C.late, orders), d: orders } : undefined, unassigned: k === 'assign' ? C.unassigned : undefined, etaMin: e.state === 'trending' ? eta(valueOf(C, k), thresholdOf(k), id) : undefined, delta: dod(null, id, k, e.state === 'critical' ? 0.1 : 0.05) });
  });

  // Partial fulfilment rising across several stores (the market-wide pattern of the scenario).
  const sys = SYSTEM_ISSUE.filter((id) => scoped.some((s) => s.id === id));
  if (sys.length) out.push({ key: 'country-pfr', state: 'trending', day: 0, kpi: 'pfrSystem', minutesAgo: ALERTS.find((a) => a.key === 'system')?.minutesAgo ?? 9, value: 0, threshold: 0, stores: sys.length, of: scoped.length, delta: dod(null, `${country}-pfr`, 'pfr', 0.1) });

  // Stores: one row per store, for its worst KPI.
  scoped.forEach((s) => {
    const evals = KPIS.map((k) => ({ k, ...evalKpi(valueOf(s, k), thresholdOf(k), `${s.id}${k}`) })).filter((e) => e.state);
    const crit = evals.filter((e) => e.state === 'critical').sort((a, b) => b.ratio - a.ratio);
    if (crit.length) {
      const w = crit[0];
      out.push({ key: s.id, state: 'critical', day: 0, kpi: w.k, storeId: s.id, minutesAgo: minutesFor(s.id), value: valueOf(s, w.k), threshold: thresholdOf(w.k), counts: w.k === 'late' ? { n: countOf(s.late, s.orders), d: s.orders } : undefined, unassigned: w.k === 'assign' ? s.unassigned : undefined, delta: dod(s, s.id, w.k, Math.min(0.2, Math.max(0, (s.late - TARGET.late) / 80))), also: crit.slice(1).map((e) => e.k) });
      return;
    }
    if (isCritical(s)) {
      // Critical in the table through a quality signal (partial fulfilment far above the store's usual level).
      out.push({ key: s.id, state: 'critical', day: 0, kpi: 'pfr', storeId: s.id, minutesAgo: minutesFor(s.id), value: s.pfr, threshold: s.usualPfr * 1.8, usual: s.usualPfr, counts: { n: countOf(s.pfr, s.orders), d: s.orders }, delta: dod(s, s.id, 'pfr', 0.1) });
      return;
    }
    const tr = evals.filter((e) => e.state === 'trending').sort((a, b) => b.ratio - a.ratio)[0];
    if (tr) out.push({ key: s.id, state: 'trending', day: 0, kpi: tr.k, storeId: s.id, minutesAgo: minutesFor(s.id), value: valueOf(s, tr.k), threshold: thresholdOf(tr.k), counts: tr.k === 'late' ? { n: countOf(s.late, s.orders), d: s.orders } : undefined, etaMin: eta(valueOf(s, tr.k), thresholdOf(tr.k), s.id + tr.k), delta: dod(s, s.id, tr.k, 0.1) });
  });

  const rank = (a: FeedAlert) => (a.state === 'critical' ? 0 : 1);
  const sev = (a: FeedAlert) => (a.state === 'critical' ? -(a.value / (a.threshold || 1)) : a.etaMin ?? 999);
  out.sort((a, b) => rank(a) - rank(b) || Number(!!a.storeId) - Number(!!b.storeId) || sev(a) - sev(b));

  // Previous days (mock, deterministic). The least severe critical store is shown as still open since yesterday.
  const prev: FeedAlert[] = [];
  const open = [...out].reverse().find((a) => a.state === 'critical' && a.storeId);
  if (open) {
    out.splice(out.indexOf(open), 1);
    prev.push({ ...open, day: 1, at: '21:40', minutesAgo: undefined });
  }
  // Recovered rows prefer stores that have no alert today, so history and today do not contradict each other.
  const flagged = new Set(out.map((x) => x.storeId));
  const calm = scoped.filter((s) => !flagged.has(s.id));
  const pool = calm.length >= 2 ? calm : scoped;
  const pick = (i: number) => pool[(i * 2 + 1) % Math.max(1, pool.length)];
  const a = pick(0);
  const c = pick(2);
  if (a) prev.push({ key: 'prev-late', state: 'recovered', day: 1, kpi: 'late', storeId: a.id, at: '19:15', value: TARGET.late - 1, threshold: TARGET.late, hours: 3 });
  if (scoped.length) prev.push({ key: 'prev-assign', state: 'recovered', day: 1, kpi: 'assign', at: '20:05', value: +(CRITICAL.assign - 0.8).toFixed(1), threshold: CRITICAL.assign, hours: 2 });
  if (c) prev.push({ key: 'prev-pfr', state: 'recovered', day: 2, kpi: 'pfr', storeId: c.id, at: '18:30', value: +(TARGET.pfr - 0.6).toFixed(1), threshold: TARGET.pfr, hours: 5 });
  if (scoped.length) prev.push({ key: 'prev-country-late', state: 'recovered', day: 2, kpi: 'late', at: '21:10', value: TARGET.late - 0.5, threshold: TARGET.late, hours: 1 });
  prev.sort((x, y) => x.day - y.day || Number(x.state === 'recovered') - Number(y.state === 'recovered'));

  return [...out, ...prev];
}

/** Informational alert types the user can show or hide (End Vision). Weather and Events have no data source yet (mock). */
export const CONTEXT_TYPES: { type: ContextType; concept: boolean; mock?: boolean }[] = [
  { type: 'campaigns', concept: false },
  { type: 'weather', concept: false, mock: true },
  { type: 'events', concept: false, mock: true },
  // End-Vision concepts shown dimmed in the Alerts panel; no data and no logic.
  { type: 'cxOpen', concept: true },
  { type: 'cxIdle', concept: true },
  { type: 'cxPicker', concept: true },
];
/** The concept alert types, in the order the panel shows them. */
export const CONCEPT_ALERTS: ContextType[] = ['cxOpen', 'cxIdle', 'cxPicker'];
const CTX_KEY = 'msm-context-alerts-v1';
export const loadContext = (): Record<string, boolean> => {
  try {
    return JSON.parse(window.localStorage.getItem(CTX_KEY) ?? '{}') as Record<string, boolean>;
  } catch {
    return {};
  }
};
export const saveContext = (v: Record<string, boolean>) => {
  try {
    window.localStorage.setItem(CTX_KEY, JSON.stringify(v));
  } catch {
    /* storage blocked: the choice still applies for this visit */
  }
};
export const contextOn = (v: Record<string, boolean>, t: ContextType) => v[t] ?? true;
const TYPE_OF: Record<ContextKind, ContextType> = { campaign: 'campaigns', weather: 'weather', event: 'events' };
/** One Context row per visible forecast item that applies to the country and whose type is switched on. */
export const contextAlerts = (country: string, on: Record<string, boolean>, items: ContextItem[]): FeedAlert[] =>
  items
    .filter((it) => it.visible && (!it.country || it.country === country) && contextOn(on, TYPE_OF[it.kind]))
    .map((it, i) => ({ key: `ctx-${it.id}`, state: 'context', day: 0, kpi: 'campaign', minutesAgo: 62 + i * 45, value: 0, threshold: 0, context: TYPE_OF[it.kind], itemId: it.id, ctxKind: it.kind }));
