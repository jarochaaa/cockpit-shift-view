/**
 * Forecast context items (mock): what is happening this week that can move the numbers.
 * They feed the Forecast banner, its carousel and the Context group of the Alerts panel, and are kept in localStorage.
 * Campaign dates and name come from the campaign calendar, the uplift from the forecasting tool and the local note from the country team
 * (owner, tool and cadence to confirm).
 */
export type ContextKind = 'campaign' | 'weather' | 'event';
export const CONTEXT_KINDS: ContextKind[] = ['campaign', 'weather', 'event'];
/** Weather and Event have no data source yet: they are labelled mock. */
export const isMockKind = (k: ContextKind) => k !== 'campaign';
export const MESSAGE_MAX = 96;

export interface ContextItem {
  id: string;
  kind: ContextKind;
  title: string;
  /** ISO dates (yyyy-mm-dd). */
  from: string;
  to: string;
  message: string;
  note: string;
  visible: boolean;
  /** Country the item applies to in the Alerts panel; empty = every country. */
  country?: string;
}

export const SEED_ITEMS: ContextItem[] = [
  { id: 'bf', kind: 'campaign', title: 'Black Friday', from: '2026-11-27', to: '2026-11-30', message: 'Orders +35% vs forecast from 18:00. Late orders and Assignment time are expected to rise.', note: '', visible: true },
  { id: 'gd', kind: 'campaign', title: 'Groceries Day', from: '2026-11-24', to: '2026-11-25', message: 'Cashback 30% from 18:00 to 23:00. Orders +22% vs forecast; Partial fulfilment may rise.', note: '', visible: true, country: 'ae' },
  { id: 'rain', kind: 'weather', title: 'Heavy rain', from: '2026-11-26', to: '2026-11-27', message: 'Heavy rain in Alexandria and Cairo. Rider supply −15%; Rider waiting (AWT) may exceed target.', note: '', visible: true, country: 'eg' },
];

const KEY = 'msm-context-items-v1';
export const loadItems = (): ContextItem[] => {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as ContextItem[] | null;
    if (Array.isArray(raw)) return raw;
  } catch {
    /* storage blocked or corrupt: fall back to the seed */
  }
  return SEED_ITEMS;
};
export const saveItems = (v: ContextItem[]) => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* storage blocked: the change still applies for this visit */
  }
};

const parts = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
/** "Nov 27 – 30", "Nov 30 – Dec 2" or "Nov 27", in the language of the UI. */
export function formatRange(from: string, to: string, lang = 'en'): string {
  if (!from) return '';
  const a = parts(from);
  const day = (d: Date) => d.toLocaleDateString(lang, { month: 'short', day: 'numeric' });
  if (!to || to === from) return day(a);
  const b = parts(to);
  return a.getMonth() === b.getMonth() ? `${day(a)} – ${b.getDate()}` : `${day(a)} – ${day(b)}`;
}
export const clipMessage = (s: string) => (s.length > MESSAGE_MAX ? `${s.slice(0, MESSAGE_MAX - 1).trimEnd()}…` : s);
