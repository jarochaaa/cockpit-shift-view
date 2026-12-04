import { useCallback, useState } from 'react';
import { METRICS, byCat } from '../../domain/metrics';
import type { BlockId } from '../../domain/metrics';

export type EditBlock = 'live' | 'perf' | 'table';
const more = (b: BlockId) => METRICS.filter((x) => x.blocks.includes(b)).map((x) => x.key);

/**
 * Every block accepts a fixed number of data points; the user picks which ones to show.
 * Default order follows how much the interviews asked for each one (Information Architecture top 10: Late orders, Assignment time,
 * Unassigned orders, Prep time, Active vs planned pickers, In-store time, Rider waiting (AWT), Partial fulfilment, Fail rate),
 * then the points added by the validation feedback.
 */
export const BLOCKS: Record<EditBlock, { capacity: number; options: string[]; defaults: string[] }> = {
  live: { capacity: 6, options: byCat([...new Set(['late', 'assign', 'unassigned', 'pickers', 'prep', 'instore', 'awt', 'pfr', 'fail', 'inprogress', 'successful', 'pending', 'perpicker', 'confirmed', 'units', 'seamless', 'issues', 'idlepickers', 'utrratio', ...more('live')])]), defaults: ['late', 'assign', 'unassigned', 'pickers', 'awt', 'successful'] },
  perf: { capacity: 8, options: byCat([...new Set(['instore', 'prep', 'awt', 'pfr', 'fail', 'late', 'assign', 'pickers', 'unassigned', 'nsfr', 'basket', 'basketunits', 'refunds', 'pending', 'perpicker', 'forecast', 'seamless', 'issues', 'idlepickers', 'utrratio', ...more('perf'), ...more('extras')])]), defaults: ['prep', 'instore', 'awt', 'pfr', 'fail', 'forecast', 'nsfr', 'basket'] },
  table: { capacity: 10, options: byCat([...new Set(['late', 'assign', 'unassigned', 'inprogress', 'pickers', 'prep', 'instore', 'awt', 'pfr', 'fail', 'age', 'successful', 'pending', 'issues', 'perpicker', 'seamless', 'idlepickers', 'utrratio', ...more('table')])]), defaults: ['late', 'assign', 'unassigned', 'prep', 'pickers', 'awt', 'pfr', 'nsfr', 'inprogress', 'successful'] },
};

const KEY = 'msm-data-layout-v8';
type Prefs = Partial<Record<EditBlock, string[]>>;

const read = (): Prefs => {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Prefs;
  } catch {
    return {};
  }
};

/** Per-block selection, kept in the browser so each user keeps their own template. */
export function useLayoutPrefs() {
  const [prefs, setPrefs] = useState<Prefs>(read);
  const get = (id: EditBlock): string[] => {
    const b = BLOCKS[id];
    const saved = (prefs[id] ?? []).filter((k) => b.options.includes(k));
    return (saved.length ? saved : b.defaults).slice(0, b.capacity);
  };
  const set = useCallback((id: EditBlock, keys: string[]) => {
    setPrefs((p) => {
      const next = { ...p, [id]: keys };
      try {
        window.localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* storage blocked: the choice still applies for this visit */
      }
      return next;
    });
  }, []);
  return { get, set };
}
