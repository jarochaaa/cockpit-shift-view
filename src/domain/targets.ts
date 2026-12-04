import { ALERT, CRITICAL, TARGET } from './monitoring';
import type { CountryId } from './monitoring';

/** Mock configuration: the per-country targets and alert thresholds a Decision Owner would configure. Not a real service. */
export interface CountryTargets {
  late: number; // % of orders
  assignTarget: number; // min
  assignAlert: number; // min
  awtTarget: number; // min
  awtAlert: number; // min
  instore: number; // min
  pfr: number; // %
  fail: number; // %
  nsfr: number; // %
}

/** Assignment time alert threshold by market: UAE 4, Kuwait / Bahrain / Qatar 5, Egypt 6 (others follow 5). */
const ASSIGN_ALERT: Partial<Record<CountryId, number>> = { ae: 4, kw: 5, bh: 5, qa: 5, eg: 6 };

export const defaultTargets = (c: CountryId): CountryTargets => {
  const assignAlert = ASSIGN_ALERT[c] ?? 5;
  return { late: 6, assignTarget: assignAlert, assignAlert, awtTarget: 8, awtAlert: 10, instore: 20, pfr: 4, fail: 2, nsfr: 95 };
};

const KEY = 'msm-targets-v1';
export type TargetsStore = Partial<Record<CountryId, Partial<CountryTargets>>>;

export const loadTargets = (): TargetsStore => {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as TargetsStore;
  } catch {
    return {};
  }
};
export const saveTargets = (s: TargetsStore) => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage blocked: values still apply for this visit */
  }
};
export const targetsFor = (c: CountryId, s: TargetsStore): CountryTargets => ({ ...defaultTargets(c), ...(s[c] ?? {}) });

/**
 * Prototype shortcut: the exported TARGET / CRITICAL / ALERT objects stay the single source for bands, cell colours,
 * the ranking score and the critical-alert count, so they are mutated in place from the saved values of the selected country.
 * Monitoring calls this on every render (it is cheap) so every child re-renders with the same numbers.
 */
export function applyTargets(t: CountryTargets) {
  TARGET.late = t.late;
  TARGET.assign = t.assignTarget;
  TARGET.awt = t.awtTarget;
  TARGET.instore = t.instore;
  TARGET.pfr = t.pfr;
  TARGET.fail = t.fail;
  TARGET.nsfr = t.nsfr;
  CRITICAL.assign = t.assignAlert;
  ALERT.assignMin = t.assignAlert;
  CRITICAL.awt = t.awtAlert;
  ALERT.awtMin = t.awtAlert;
}
