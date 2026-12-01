import { coverage, criticalCount, instore, prep, score } from '../../domain/monitoring';
import type { StoreRow } from '../../domain/monitoring';
import { storeSeamless } from '../../domain/mvp';
import { METRIC, storeLive, storeValue, vsYesterday } from '../../domain/metrics';

/** Shared by the list and the cards: the column (or "critical") and whether the worst or the best store comes first. */
export interface SortState {
  key: string;
  dir: 'worst' | 'best';
}
export const DEFAULT_SORT: SortState = { key: 'critical', dir: 'worst' };
export const isDefaultSort = (s: SortState) => s.key === DEFAULT_SORT.key && s.dir === DEFAULT_SORT.dir;

/** Where a lower value is the worse one. */
export const lowerIsWorse = (k: string) => k === 'pickers' || k === 'successful' || k === 'basket' || k === 'utrratio' || METRIC[k]?.good === 'high';

/** Higher = worse, so "worst first" is a plain descending sort. Default "critical" is the alert count first, then the ranking score. */
export function badness(s: StoreRow, k: string): number {
  switch (k) {
    case 'name':
      return 0;
    case 'critical':
      return criticalCount(s) * 1000 + score(s);
    case 'late':
      return s.late;
    case 'assign':
      return s.assign;
    case 'unassigned':
      return s.unassigned;
    case 'prep':
      return prep(s);
    case 'instore':
      return instore(s);
    case 'awt':
      return s.awt;
    case 'pfr':
      return s.pfr;
    case 'fail':
      return s.fail;
    case 'age':
      return s.age;
    case 'pickers':
      return -coverage(s);
    case 'inprogress':
      return storeLive(s).inProgress;
    case 'successful':
      return -storeLive(s).successful;
    case 'pending':
      return storeLive(s).pending;
    case 'issues':
      return storeLive(s).issues.open;
    case 'perpicker':
      return storeLive(s).perPicker;
    case 'seamless':
      return storeSeamless(s).rate;
    case 'idlepickers':
      return s.idle / Math.max(1, s.idle + s.active);
    case 'utrratio':
      return -(s.active / Math.max(0.1, s.idle + 0.2 * s.active));
    case 'vsyday':
      return vsYesterday(s).delta;
    default:
      return METRIC[k] ? (METRIC[k].good === 'low' ? 1 : -1) * storeValue(METRIC[k], s) : 0;
  }
}

export const sortStores = (list: StoreRow[], sort: SortState) => {
  // Alphabetical: first click A to Z (the "worst" slot), second Z to A.
  if (sort.key === 'name') return [...list].sort((a, b) => (sort.dir === 'worst' ? 1 : -1) * a.name.localeCompare(b.name, undefined, { numeric: true }));
  const sign = sort.dir === 'worst' ? -1 : 1;
  return [...list].sort((a, b) => sign * (badness(a, sort.key) - badness(b, sort.key)) || badness(b, 'critical') - badness(a, 'critical'));
};
