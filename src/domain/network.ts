import type { StoreRow } from './monitoring';

/** Shape of a normal day, hour 0 to 23, relative to the evening peak. */
const SHAPE = [0.05, 0.02, 0.01, 0, 0, 0, 0.01, 0.04, 0.12, 0.2, 0.28, 0.35, 0.42, 0.4, 0.36, 0.34, 0.4, 0.55, 0.75, 0.92, 1, 0.9, 0.55, 0.22];

/** Current time in the mock day: hour 19, 55% of the way through it. */
export const NOW_HOUR = 19;
export const NOW_FRACTION = 0.55;

const noise = (seed: string) => {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};

export interface Series {
  /** Completed or in-progress value per hour, null for hours that have not started. */
  actual: (number | null)[];
  /** What is still expected: rest of the current hour and the hours to come. */
  projection: (number | null)[];
  forecast: number[];
  usual: number[];
  preorders: number[];
}

export interface NetworkDay {
  hours: number[];
  orders: Series;
  units: Series;
  pickers: { active: (number | null)[]; peak: (number | null)[]; planned: number[]; required: number[]; usual: number[]; avg10: number; avg60: number };
  inProgress: number;
  onHold: number;
  confirmed: number;
  unitsDone: number;
}

/**
 * Aggregated mock day for the whole network in scope (never one store): orders and units per hour against forecast and usual,
 * and pickers per hour against the plan. Scaled from the current last-hour orders and the current active / planned pickers.
 */
export function networkDay(list: StoreRow[], active: number, planned: number): NetworkDay {
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const lastHour = list.reduce((n, s) => n + s.orders, 0) || 1;
  const uplift = 1.22;
  const peak = lastHour / (SHAPE[NOW_HOUR - 1] * 1.05 * uplift);
  const usualO = hours.map((h) => SHAPE[h] * peak);
  const forecastO = usualO.map((v) => v * 1.05);
  const basket = (h: number) => 15.4 + noise(`b${h}`) * 1.6;

  const actualO = hours.map((h) => (h < NOW_HOUR ? Math.round(forecastO[h] * (uplift - 0.03 + noise(`o${h}`) * 0.06)) : h === NOW_HOUR ? Math.round(forecastO[h] * uplift * NOW_FRACTION) : null));
  const projO = hours.map((h) => (h < NOW_HOUR ? null : h === NOW_HOUR ? Math.round(forecastO[h] * uplift * (1 - NOW_FRACTION)) : Math.round(forecastO[h] * uplift)));
  const preO = hours.map((h) => Math.round(forecastO[h] * (0.03 + noise(`p${h}`) * 0.02)));
  const toUnits = (a: number[]) => a.map((v, h) => Math.round(v * basket(h)));
  const orders: Series = { actual: actualO, projection: projO, forecast: forecastO.map(Math.round), usual: usualO.map(Math.round), preorders: preO };
  const units: Series = {
    actual: actualO.map((v, h) => (v == null ? null : Math.round(v * basket(h)))),
    projection: projO.map((v, h) => (v == null ? null : Math.round(v * basket(h)))),
    forecast: toUnits(forecastO),
    usual: toUnits(usualO),
    preorders: toUnits(preO),
  };

  const confirmed = actualO.reduce<number>((n, v) => n + (v ?? 0), 0);
  const unitsDone = Math.round(units.actual.reduce<number>((n, v) => n + (v ?? 0), 0) * 0.97);
  const inProgress = Math.round((lastHour * 25) / 60);
  const onHold = Math.round(inProgress * 0.045);

  // Pickers: planned and required follow the forecast; active is a share of the plan, the current hour is the live value.
  const perOrder = (planned * 1.12) / Math.max(1, forecastO[NOW_HOUR] * uplift);
  const plannedP = hours.map((h) => Math.round(forecastO[h] * 1.08 * perOrder));
  const requiredP = hours.map((h) => Math.round(forecastO[h] * uplift * perOrder));
  const activeP = hours.map((h) => (h < NOW_HOUR ? Math.round(plannedP[h] * (0.8 + noise(`a${h}`) * 0.14)) : h === NOW_HOUR ? active : null));
  const peakP = activeP.map((v) => (v == null ? null : Math.round(v * 1.16) + 1));
  const usualP = usualO.map((v) => Math.round(v * perOrder * 0.92));
  return {
    hours,
    orders,
    units,
    pickers: { active: activeP, peak: peakP, planned: plannedP, required: requiredP, usual: usualP, avg10: Math.round(active * 1.07), avg60: active },
    inProgress,
    onHold,
    confirmed,
    unitsDone,
  };
}
