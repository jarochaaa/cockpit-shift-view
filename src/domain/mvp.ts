import { METRIC, countryValue, storeLive, storeValue } from './metrics';
import { NOW_HOUR } from './network';
import type { NetworkDay } from './network';
import { countOf, windowOrders } from './live';
import type { StoreRow } from './monitoring';

/**
 * MVP Overview data (PM sheet, tab "Definitions comparison", rows above the UTR line).
 * Mock and deterministic. Every country value is a sum of store counts; rates are derived from those sums, never averaged.
 */
export type MvpWin = '1h' | '6h' | 'today' | '24h' | 'week';
export const MVP_WINDOWS: MvpWin[] = ['1h', '6h', 'today', '24h', 'week'];
export type MvpGraphKey = 'successful' | 'prep' | 'dispatch' | 'putaway' | 'utr' | 'pfr';
export const MVP_GRAPH_KEYS: MvpGraphKey[] = ['successful', 'prep', 'dispatch', 'putaway', 'utr', 'pfr'];

const rand = (seed: string) => {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};

/** Longer windows smooth out the evening peak, so speed and quality values are a little better than in the last hour. */
const WIN_FACTOR: Record<MvpWin, number> = { '1h': 1, '6h': 0.97, today: 0.93, '24h': 0.9, week: 0.92 };
const inWin = (key: string, v: number, w: MvpWin, good: 'low' | 'high' = 'low') => {
  if (w === '1h') return v;
  const f = WIN_FACTOR[w] * (1 + (rand(`${key}${w}`) - 0.5) * 0.06);
  return good === 'low' ? v * f : v / f;
};

/** Orders placed in the window across the stores in scope. The week is seven mock days. */
export function mvpOrders(w: MvpWin, lastHour: number, day: NetworkDay) {
  return w === 'week' ? Math.round(windowOrders('24h', lastHour, day, NOW_HOUR) * 7 * 0.96) : windowOrders(w, lastHour, day, NOW_HOUR);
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

/** The nine key metrics of the MVP, for the stores in scope and the chosen window. */
export function mvpMetrics(list: StoreRow[], day: NetworkDay, w: MvpWin) {
  const lastHour = sum(list, (s) => s.orders);
  const total = mvpOrders(w, lastHour, day);
  const scale = total / Math.max(1, lastHour);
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

/**
 * Hourly series of the graph for today (null for hours that have not started): successful orders, or a mock hourly curve of the
 * other metrics around today's value. Load follows the same day shape as the orders.
 */
export function mvpSeries(key: MvpGraphKey, list: StoreRow[], day: NetworkDay): (number | null)[] {
  const actual = day.orders.actual;
  const peak = Math.max(...actual.map((v) => v ?? 0), 1);
  const m = mvpMetrics(list, day, 'today');
  const fail = m.failCount / Math.max(1, m.orders);
  const base: Record<Exclude<MvpGraphKey, 'successful'>, { v: number; load: number; dec: number }> = {
    prep: { v: m.prep, load: 0.35, dec: 1 },
    dispatch: { v: inWin('dispatch', countryValue(METRIC.dispatch, list), 'today'), load: 0.3, dec: 1 },
    putaway: { v: inWin('putaway', countryValue(METRIC.putaway, list), 'today'), load: -0.25, dec: 0 },
    utr: { v: m.utr, load: -0.3, dec: 2 },
    pfr: { v: (m.pfrCount / Math.max(1, m.orders)) * 100, load: 0.2, dec: 2 },
  };
  return actual.map((a, h) => {
    if (a == null) return null;
    if (key === 'successful') return Math.round(a * (1 - fail - 0.012));
    const b = base[key];
    const load = a / peak;
    const v = b.v * (1 + b.load * (load - 0.5) + (rand(`${key}${h}`) - 0.5) * 0.12);
    return +v.toFixed(b.dec);
  });
}

/** Seamless order rate of one store for the last hour: orders partial, refunded, compensated or late, counted once (same model as the tile). */
export function storeSeamless(s: StoreRow) {
  const n = s.orders;
  const a = countOf(100 - storeValue(METRIC.nsfr, s), n);
  const b = countOf(s.late, n);
  const bad = Math.min(n, a + b - Math.round((a * b) / Math.max(1, n)));
  return { n: bad, of: n, rate: (bad / Math.max(1, n)) * 100 };
}

/** Prep time by hour split into its three stages, in the shares of today's average (mock). */
export function mvpStageSeries(list: StoreRow[], day: NetworkDay) {
  const m = mvpMetrics(list, day, 'today');
  const total = mvpSeries('prep', list, day);
  const part = (x: number) => total.map((v) => (v == null ? null : +((v * x) / Math.max(0.01, m.prep)).toFixed(2)));
  return { assign: part(m.assign), pick: part(m.pick), pack: part(m.pack) };
}
