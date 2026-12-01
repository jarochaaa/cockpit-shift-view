import { useEffect, useState } from 'react';
import type { NetworkDay } from './network';

const pad = (n: number) => String(n).padStart(2, '0');
const rand = (seed: string) => {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};

/** Mock freshness: data refreshes every 5 min, so the shown time is the current local time rounded down to the last 5 min. */
export const updatedAt = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes() - (d.getMinutes() % 5))}`;
export function useUpdated() {
  const [v, setV] = useState(updatedAt);
  useEffect(() => {
    const id = window.setInterval(() => setV(updatedAt()), 30000);
    return () => window.clearInterval(id);
  }, []);
  return v;
}

/** A rate and its order base turned into a count, e.g. 7.7% of 692 orders = 53. */
export const countOf = (ratePct: number, orders: number) => Math.round((ratePct / 100) * orders);

// ---- Time window of Country performance -------------------------------------------------------------------------
export type Win = 'today' | 'yday' | '1h' | '6h' | '12h' | '24h';
export const WINDOWS: Win[] = ['today', 'yday', '1h', '6h', '12h', '24h'];
/** Longer windows smooth out the evening peak, so speed and quality rates are a little better than in the last hour. */
const WIN_FACTOR: Record<Win, number> = { '1h': 1, '6h': 0.97, '12h': 0.94, '24h': 0.9, today: 0.93, yday: 0.92 };
export function inWindow(key: string, v: number, w: Win, good: 'low' | 'high' = 'low') {
  if (w === '1h') return v;
  const f = WIN_FACTOR[w] * (1 + (rand(`${key}${w}`) - 0.5) * 0.06);
  return good === 'low' ? v * f : v / f;
}
const sum = (a: (number | null)[], from: number, to: number) => a.slice(Math.max(0, from), to + 1).reduce<number>((n, v) => n + (v ?? 0), 0);
/** Orders inside the window: the last hour is the live weight of the stores, the others add up the mock day. */
export function windowOrders(w: Win, lastHour: number, day: NetworkDay, nowHour: number) {
  const a = day.orders.actual;
  switch (w) {
    case '1h':
      return lastHour;
    case 'today':
      return day.confirmed;
    case 'yday':
      return Math.round(day.orders.usual.reduce<number>((n, v) => n + v, 0) * 1.04);
    case '6h':
      return sum(a, nowHour - 5, nowHour);
    case '12h':
      return sum(a, nowHour - 11, nowHour);
    case '24h':
      return day.confirmed + sum(day.orders.usual, nowHour + 1, 23);
  }
}

// ---- Date filter and comparisons --------------------------------------------------------------------------------
export type Range = 'today' | 'yesterday' | '7d' | 'custom';
export interface Base {
  range: Range;
  from: string;
  to: string;
}
const dayDiff = (a: string, b: string) => Math.max(1, Math.min(31, Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1));
export const baseDays = (b: Base) => (b.range === '7d' ? 7 : b.range === 'custom' && b.from && b.to ? dayDiff(b.from, b.to) : 1);

/**
 * Successful orders for the base period at the same time of day, with DoD / WoW / MoM deltas (%).
 * Mock: today = confirmed so far less failed and cancelled; other periods scale a full day; deltas are deterministic per base.
 */
export function successful(day: NetworkDay, fail: number, b: Base) {
  const sofar = Math.round(day.confirmed * (1 - fail / 100 - 0.012));
  const fullDay = Math.round((sum(day.orders.actual, 0, 23) + sum(day.orders.projection, 0, 23)) * (1 - fail / 100 - 0.012));
  const value = b.range === 'today' ? sofar : Math.round(fullDay * (b.range === 'yesterday' ? 0.97 : baseDays(b) * 0.96));
  const seed = `${b.range}${b.from}${b.to}`;
  const d = (k: string, lo: number, hi: number) => +(lo + rand(seed + k) * (hi - lo)).toFixed(1);
  return { value, dod: d('d', -6, 9), wow: d('w', -8, 8), mom: d('m', 2, 14) };
}

// ---- Live order issues ------------------------------------------------------------------------------------------
/** Share of orders in progress held up by each issue, and the share of those already being actioned (mock). */
export const ISSUES = [
  { key: 'oos', share: 0.06, actioned: 0.62 },
  { key: 'sub', share: 0.045, actioned: 0.7 },
  { key: 'rider', share: 0.03, actioned: 0.55 },
  { key: 'pay', share: 0.02, actioned: 0.45 },
  { key: 'unreach', share: 0.018, actioned: 0.5 },
  { key: 'addr', share: 0.015, actioned: 0.8 },
] as const;
export const liveIssues = (inProgress: number) => ISSUES.map((i) => {
  const open = Math.max(1, Math.round(inProgress * i.share));
  return { key: i.key, open, actioned: Math.round(open * i.actioned) };
});

/** Orders per active picker in the last hour (UTR proxy); above this mock threshold the tile flags possible fatigue. */
export const FATIGUE_ORDERS_PER_PICKER = 8;
/** Pending approval: partial fulfilment orders waiting for the customer or the store to approve the change (mock 35% of the last hour's partial fulfilment). */
export const pendingApproval = (orders: number, pfr: number) => Math.round(countOf(pfr, orders) * 0.35);
