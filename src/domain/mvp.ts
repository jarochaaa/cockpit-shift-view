import { METRIC, countryValue, storeLive, storeValue } from './metrics';
import { NOW_FRACTION, NOW_HOUR } from './network';
import type { NetworkDay } from './network';
import { countOf, windowOrders } from './live';
import type { Win } from './live';
import type { StoreRow } from './monitoring';

/**
 * MVP Overview data (PM sheet, tab "Definitions comparison", rows above the UTR line).
 * Mock and deterministic. Every country value is a sum of store counts; rates are derived from those sums, never averaged.
 */
export type MvpWin = '1h' | '6h' | '12h' | '24h' | 'today' | 'yday' | 'week';
export const MVP_WINDOWS: MvpWin[] = ['today', 'yday', '24h', '12h', '6h', '1h', 'week'];
export type MvpGraphKey = 'successful' | 'prep' | 'dispatch' | 'putaway' | 'utr' | 'pfr';
export const MVP_GRAPH_KEYS: MvpGraphKey[] = ['successful', 'prep', 'dispatch', 'putaway', 'utr', 'pfr'];

const rand = (seed: string) => {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};

/** Longer windows smooth out the evening peak, so speed and quality values are a little better than in the last hour. */
const WIN_FACTOR: Record<MvpWin, number> = { '1h': 1, '6h': 0.97, '12h': 0.94, today: 0.93, yday: 0.92, '24h': 0.9, week: 0.92 };
const inWin = (key: string, v: number, w: MvpWin, good: 'low' | 'high' = 'low') => {
  if (w === '1h') return v;
  const f = WIN_FACTOR[w] * (1 + (rand(`${key}${w}`) - 0.5) * 0.06);
  return good === 'low' ? v * f : v / f;
};

/** Orders placed in the window across the stores in scope. The week is seven mock days. */
export function mvpOrders(w: MvpWin, lastHour: number, day: NetworkDay) {
  if (w === 'week') return Math.round(windowOrders('24h', lastHour, day, NOW_HOUR) * 7 * 0.96);
  if (w === 'yday') return Math.round(day.orders.usual.reduce((n, v) => n + v, 0) * 1.04);
  return windowOrders(w as Win, lastHour, day, NOW_HOUR);
}

/** Today vs yesterday and this week vs last week, in % (mock, deterministic per metric and window). */
export function mvpCompare(key: string, w: MvpWin) {
  const d = (k: string, lo: number, hi: number) => +(lo + rand(`${key}${w}${k}`) * (hi - lo)).toFixed(1);
  return { dod: d('d', -7, 9), wow: d('w', -8, 8) };
}

const sum = <T,>(list: T[], f: (x: T) => number) => list.reduce((n, x) => n + f(x), 0);

/** Live tiles: counts summed across stores. Late = orders placed more than 5 minutes ago and still open. */
export function mvpLive(list: StoreRow[]) {
  const inProgress = sum(list, (s) => storeLive(s).inProgress);
  const onHold = sum(list, (s) => storeLive(s).onHold);
  const late = sum(list, (s) => Math.round((storeLive(s).inProgress * s.late) / 100));
  return { late, inProgress, onHold, unassigned: sum(list, (s) => s.unassigned), idle: sum(list, (s) => s.idle), active: sum(list, (s) => s.active) };
}

/** Top refunded SKU in the period (mock): fixed list, the share depends on the window. */
const SKUS = ['Fresh milk 1 L', 'Eggs 12 pack', 'Bananas 1 kg', 'Tomatoes 1 kg', 'Chicken breast 500 g'];
const MIN_ORDER_ISSUES = 0.045;

/** The nine key metrics of the MVP, for the stores in `list` (of the scope `base`) and the chosen window. */
export function mvpMetrics(list: StoreRow[], day: NetworkDay, w: MvpWin, base: StoreRow[] = list) {
  const lastHour = sum(list, (s) => s.orders);
  // `base` is the whole scope the window's orders belong to: a single store gets its share of it, so store rows add up to the card.
  const baseHour = sum(base, (s) => s.orders);
  const total = mvpOrders(w, baseHour, day);
  const scale = total / Math.max(1, baseHour);
  // Orders per store in the window: the store's last-hour weight scaled to the window, so counts add up to the country figure.
  const D = (s: StoreRow) => Math.round(s.orders * scale);
  const orders = sum(list, D);

  const fail = sum(list, (s) => countOf(inWin('fail', s.fail, w), D(s)));
  const pfr = sum(list, (s) => countOf(inWin('pfr', s.pfr, w), D(s)));
  const successful = orders - fail - Math.round(orders * 0.012);
  const basket = inWin('basket', countryValue(METRIC.basketunits, list), w);
  const units = Math.round(successful * basket);
  const active = Math.max(1, sum(list, (s) => s.active));

  // Time metrics: order-weighted mean of store values (a mean of minutes, not of rates).
  const wmean = (f: (s: StoreRow) => number) => sum(list, (s) => f(s) * s.orders) / Math.max(1, lastHour);
  const assign = inWin('assign', wmean((s) => s.assign), w);
  const pick = inWin('pick', wmean((s) => s.pick), w);
  const pack = inWin('pack', wmean((s) => s.pack), w);
  const prepMin = assign + pick + pack;

  // Seamless order rate: orders that are partial, refunded or compensated (nSFR basis) or late, each order counted once.
  // The two groups overlap by chance (independence assumption of the mock), so the union is a + b - overlap.
  const seamless = sum(list, (s) => {
    const n = D(s);
    const a = countOf(100 - storeValue(METRIC.nsfr, s), n);
    const b = countOf(inWin('late', s.late, w), n);
    return Math.min(n, a + b - Math.round((a * b) / Math.max(1, n)));
  });

  const issues = sum(list, (s) => Math.round(D(s) * MIN_ORDER_ISSUES * (0.6 + 0.8 * rand(`${s.id}iss`))));
  const sku = SKUS[Math.floor(rand(`sku${w}`) * SKUS.length)];
  const skuRefunds = Math.max(3, Math.round(issues * (0.1 + rand(`skuN${w}`) * 0.06)));

  // UTR = active time / idle time. Mock picker minutes: idle time = idle pickers plus a 20% share of the active ones (waiting between orders).
  const activeTime = sum(list, (s) => s.active);
  const idleTime = sum(list, (s) => s.idle + 0.2 * s.active);
  const utr = inWin('utr', activeTime / Math.max(0.1, idleTime), w, 'high');

  return {
    orders,
    successful,
    units,
    perPicker: successful / active,
    basket,
    assign,
    pick,
    pack,
    prep: prepMin,
    seamlessCount: seamless,
    pfrCount: pfr,
    failCount: fail,
    issues,
    issueRate: (issues / Math.max(1, orders)) * 100,
    sku,
    skuRefunds,
    utr,
  };
}

/** One bar of the graph: an hour of the day ('h'), the minute of the day at which a 10-minute slot ends ('m') or a day counted back from today ('d'). */
export interface MvpSlot {
  kind: 'h' | 'm' | 'd';
  n: number;
}
export interface MvpGraph {
  slots: MvpSlot[];
  /** The metric per slot (null for slots that have not started). */
  values: (number | null)[];
  /** The same metric one period earlier: same hours the day before, or the same days the week before. */
  prev: (number | null)[];
  /** Prep time only: the three stages of each bar. */
  stages?: { assign: (number | null)[]; pick: (number | null)[]; pack: (number | null)[] };
  /** Where "Now" sits across the plot (0 to 1); null when the period is over. */
  now: number | null;
}

/**
 * Graph series for the chosen period: successful orders, or a mock curve of the other metrics around the period's value.
 * Hourly for today, yesterday, 24, 12 and 6 hours; 10-minute slots for the last hour; daily for the week. Load follows the day shape of the orders.
 */
export function mvpGraph(key: MvpGraphKey, list: StoreRow[], day: NetworkDay, w: MvpWin): MvpGraph {
  const hod = (a: number) => ((a % 24) + 24) % 24;
  const usual = day.orders.usual;
  const lastHour = Math.max(1, sum(list, (s) => s.orders));
  const hourly = (from: number, to: number, now: number | null) => {
    const a = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    return {
      slots: a.map((x): MvpSlot => ({ kind: 'h', n: hod(x) })),
      ord: a.map((x) => (x >= 0 ? day.orders.actual[hod(x)] ?? null : Math.round(usual[hod(x)] * (1.03 + (rand(`y${x}`) - 0.5) * 0.06)))),
      prevOrd: a.map((x) => Math.round(usual[hod(x)] * (0.98 + (rand(`p${x}`) - 0.5) * 0.08))),
      now,
    };
  };
  const setup = (() => {
    switch (w) {
      case 'today':
        return hourly(6, 23, (NOW_HOUR + NOW_FRACTION - 6) / 18);
      case 'yday':
        return hourly(-18, -1, null);
      case '24h':
        return hourly(NOW_HOUR - 23, NOW_HOUR, (23 + NOW_FRACTION) / 24);
      case '12h':
        return hourly(NOW_HOUR - 11, NOW_HOUR, (11 + NOW_FRACTION) / 12);
      case '6h':
        return hourly(NOW_HOUR - 5, NOW_HOUR, (5 + NOW_FRACTION) / 6);
      case '1h': {
        const nowMin = NOW_HOUR * 60 + Math.round(NOW_FRACTION * 60);
        const j = [0, 1, 2, 3, 4, 5];
        return {
          slots: j.map((i): MvpSlot => ({ kind: 'm', n: nowMin - (5 - i) * 10 })),
          ord: j.map((i) => Math.round((lastHour / 6) * (0.9 + rand(`m${i}`) * 0.2))),
          prevOrd: j.map((i) => Math.round((lastHour / 6) * (0.85 + rand(`pm${i}`) * 0.2))),
          now: 1 - 0.02,
        };
      }
      case 'week': {
        const full = Math.round(usual.reduce((n, v) => n + v, 0) * 1.04);
        const d = [6, 5, 4, 3, 2, 1, 0];
        return {
          slots: d.map((n): MvpSlot => ({ kind: 'd', n })),
          ord: d.map((n) => (n === 0 ? day.confirmed : Math.round(full * (0.92 + rand(`wk${n}`) * 0.14)))),
          prevOrd: d.map((n) => Math.round(full * (0.9 + rand(`pw${n}`) * 0.14))),
          now: (6 + (NOW_HOUR + NOW_FRACTION) / 24) / 7,
        };
      }
    }
  })();
  const { slots, ord, prevOrd, now } = setup;
  const m = mvpMetrics(list, day, w);
  const fail = m.failCount / Math.max(1, m.orders);
  const peak = Math.max(...ord.map((v) => v ?? 0), 1);
  const peakPrev = Math.max(...prevOrd, 1);
  const base: Record<Exclude<MvpGraphKey, 'successful'>, { v: number; load: number; dec: number }> = {
    prep: { v: m.prep, load: 0.35, dec: 1 },
    dispatch: { v: inWin('dispatch', countryValue(METRIC.dispatch, list), w), load: 0.3, dec: 1 },
    putaway: { v: inWin('putaway', countryValue(METRIC.putaway, list), w), load: -0.25, dec: 0 },
    utr: { v: m.utr, load: -0.3, dec: 2 },
    pfr: { v: (m.pfrCount / Math.max(1, m.orders)) * 100, load: 0.2, dec: 2 },
  };
  // value of a slot given its orders (or null), the load against the busiest slot and a seed for the little wobble
  const at = (o: number | null, pk: number, seed: string, shift: number) => {
    if (o == null) return null;
    if (key === 'successful') return Math.round(o * (1 - fail * (1 + shift) - 0.012));
    const b = base[key];
    return +(b.v * (1 + shift) * (1 + b.load * (o / pk - 0.5) + (rand(seed) - 0.5) * 0.12)).toFixed(b.dec);
  };
  const shiftPrev = (rand(`${key}${w}shift`) - 0.4) * 0.1;
  const values = ord.map((o, i) => at(o, peak, `${key}${w}${i}`, 0));
  const prev = prevOrd.map((o, i) => at(o, peakPrev, `${key}${w}p${i}`, shiftPrev));
  let stages: MvpGraph['stages'];
  if (key === 'prep') {
    const part = (x: number) => values.map((v) => (v == null ? null : +((v * x) / Math.max(0.01, m.prep)).toFixed(2)));
    stages = { assign: part(m.assign), pick: part(m.pick), pack: part(m.pack) };
  }
  return { slots, values, prev, stages, now };
}

/** Seamless order rate of one store for the last hour: orders partial, refunded, compensated or late, counted once (same model as the tile). */
export function storeSeamless(s: StoreRow) {
  const n = s.orders;
  const a = countOf(100 - storeValue(METRIC.nsfr, s), n);
  const b = countOf(s.late, n);
  const bad = Math.min(n, a + b - Math.round((a * b) / Math.max(1, n)));
  return { n: bad, of: n, rate: (bad / Math.max(1, n)) * 100 };
}

