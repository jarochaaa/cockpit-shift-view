import { Children, Fragment, cloneElement, createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { IconButton } from '../../cape/IconButton';
import type { CSSProperties, Dispatch, ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Avatar } from '../../cape/Avatar';
import { Button } from '../../cape/Button';
import { Indicator } from '../../cape/Indicator';
import { Select } from '../../cape/Select';
import { Tag } from '../../cape/Tag';
import helpCircle from '../../assets/v2/help-circle.svg';
import notifications from '../../assets/v2/notifications.svg';
import { COUNTRIES, criticalCount, FEASIBILITY, SECONDARY, STORES, TARGET, aggregate, band, cell, deviation, instore, nextAction, prep, score } from '../../domain/monitoring';
import type { Band, CountryId, RegionId, SignalKey, StoreRow, Zone } from '../../domain/monitoring';
import type { Action } from '../../state';
import { CapeIcon } from '../legacy/icons';
import { Drawer } from '../prod/Drawers';
import { EditData } from './EditData';
import { useBlueprint, useCharts, useMvp } from '../tier';
import { useLayoutPrefs } from './layout';
import type { EditBlock } from './layout';
import { useMobile } from '../v2/useMobile';
import { METRIC, countryValue, fatigued, metricBand, storeLive, storeValue, vsYesterday } from '../../domain/metrics';
import type { Metric } from '../../domain/metrics';
import { IA_ROWS } from '../../board/iaData';
import './strings';
import { AttentionPanel } from './AttentionPanel';
import type { AlertRow } from './AttentionPanel';
import { CONCEPT_ALERTS, buildFeed, contextAlerts, contextOn, loadContext, saveContext } from '../../domain/alerts';
import { histDays, histPeriod, histValue } from '../../domain/history';
import type { HistRange } from '../../domain/history';
import { HistoryDrawer } from './HistoryDrawer';
import type { AlertKpi } from '../../domain/alerts';
import { FilterChips } from './FilterChips';
import { CardHead, DateControl, PerfFilter, StoresFilter, StoresSort } from './OverviewControls';
import type { StatusOpt } from './OverviewControls';
import { DEFAULT_SORT, badness, isDefaultSort, lowerIsWorse, sortStores } from './storeSort';
import type { SortState } from './storeSort';
import type { FilterChip } from './FilterChips';
import { Blueprint } from './Blueprint';
import { MvpOverview, MvpTime } from './MvpOverview';
import { MetricGraphCard } from './MetricGraphCard';
import { mvpLive, mvpMetrics, storeSeamless } from '../../domain/mvp';
import type { MvpWin } from '../../domain/mvp';
import { Bullet, Sparkline } from './Charts';
import type { Trend } from './Charts';
import { NewsBanner } from './NewsBanner';
import { AlertDrawer } from './AlertDrawer';
import { ContextDrawer } from './ContextDrawer';
import { loadItems, saveItems } from '../../domain/context';
import type { ContextItem } from '../../domain/context';
import { OrdersUnitsChart, PickersChart } from './NetworkCharts';
import { networkDay, NOW_HOUR } from '../../domain/network';
import { FATIGUE_ORDERS_PER_PICKER, countOf, inWindow, liveIssues, pendingApproval, successful, useUpdated, windowOrders } from '../../domain/live';
import type { Base, Win } from '../../domain/live';
import { applyTargets, defaultTargets, loadTargets, saveTargets, targetsFor } from '../../domain/targets';
import type { CountryTargets } from '../../domain/targets';
import type { ReactNode } from 'react';
import './monitoring.css';

const byId = (id: string) => STORES.find((s) => s.id === id)!;
const REGIONS: RegionId[] = ['mena', 'latam', 'europe', 'apac'];
const pct = (v: number, d = 1) => `${v.toFixed(d)}%`;
const signed = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v * 100))}%`;

const RationalesOn = createContext(true);
const POP_W = 300;
/** Data points that share the definition written for the MVP tile of the same name. */
const DEF_ALIAS: Record<string, string> = { seamless: 'mvpSeamless', idlepickers: 'mvpPickers', utrratio: 'mvpUtr' };

/** Soft grey "i" with two layers. The Definition (what it is, formula, where the target comes from, who can configure it, source, freshness)
 *  is always visible; the design rationale (why / where / how, feasibility) only shows when Rationales is on, below the definition.
 *  The popover is portalled and kept inside the viewport, so it never resizes or clips the layout. */
export function Info({ k, extra }: { k: string; extra?: ReactNode }) {
  const { t, i18n } = useTranslation();
  const on = useContext(RationalesOn);
  const updated = useUpdated();
  const mvp = useMvp();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<CSSProperties>({});
  const btn = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left - 8, window.innerWidth - POP_W - 8));
    const below = r.bottom + 6;
    const room = window.innerHeight - below - 8;
    const above = r.top - 14;
    setPos(room < 420 && above > room ? { left, bottom: window.innerHeight - r.top + 6, maxHeight: above } : { left, top: below, maxHeight: room });
  }, [open]);
  const metric = METRIC[k];
  const row = metric ? IA_ROWS.find((r) => r.metric === metric.ia) : undefined;
  const tbc = t('msm.tbc');
  const fill = (s: string) => (s === '[tbc]' ? tbc.charAt(0).toUpperCase() + tbc.slice(1) : s.split('[tbc]').join(tbc));
  const raw = t(`msm.def.${DEF_ALIAS[k] ?? k}`, { returnObjects: true, defaultValue: '' }) as unknown;
  const def: string[] | null = Array.isArray(raw) ? (raw as string[]).map(fill) : row ? [row.desc, fill('[tbc]'), fill('[tbc]'), fill('[tbc]'), row.source] : null;
  if (!def && !on) return null;
  const rk = ['nsfr', 'basket', 'refunds', 'forecast'].includes(k) ? 'secondary' : k;
  const feas = row ? row.feas : (FEASIBILITY[k] ?? FEASIBILITY[rk] ?? null);
  const rr = t(`msm.r.${rk}`, { returnObjects: true, defaultValue: '' }) as unknown;
  const rat: string[] | null = row ? [`Critical when: ${row.critical}`, `Target cluster: ${row.persona}. Evidence: ${row.evidence}.`, `Expected action: ${row.action}`] : Array.isArray(rr) ? (rr as string[]) : null;
  const src = row ? row.source : t(`msm.rs.${rk}`, { defaultValue: '' });
  // MVP popovers stay short: definition, how it is counted and last updated (no target, configuration or source rows).
  const F = (mvp ? ['def', 'formula'] : ['def', 'formula', 'target', 'config', 'source']) as readonly ('def' | 'formula' | 'target' | 'config' | 'source')[];
  return (
    <span className="msm-info" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <IconButton ref={btn} className="msm-info__btn" aria-label={t('msm.info.label')} aria-expanded={open} onClick={() => setOpen(!open)} onBlur={() => setOpen(false)}>
        <CapeIcon name="info" size={16} />
      </IconButton>
      {open &&
        createPortal(
          <span className="msm-info__pop" role="tooltip" dir={i18n.dir()} style={{ ...pos, width: POP_W }}>
            {def && (
              <>
                {F.map((f, i) => (
                  <Fragment key={f}>
                    <b>{t(`msm.def.f.${f}`)}</b>
                    <span>{def[i]}</span>
                  </Fragment>
                ))}
                {extra}
                <b>{t('msm.def.f.updated')}</b>
                <span>{updated}</span>
              </>
            )}
            {on && rat && (
              <>
                <b className="msm-info__sec">{t('msm.info.rationale')}</b>
                <b>{t('msm.info.why')}</b>
                <span>{rat[0]}</span>
                <b>{t('msm.info.where')}</b>
                <span>{rat[1]}</span>
                <b>{t('msm.info.how')}</b>
                <span>{rat[2]}</span>
                {!mvp && (
                  <>
                    <b>{t('msm.info.src')}</b>
                    <span>{src}</span>
                  </>
                )}
                <b>{t('msm.info.feas')}</b>
                <span className={`msm-info__feas${feas == null ? ' msm-info__feas--unknown' : ''}`}>
                  {feas == null ? t('msm.info.unknown') : `${feas}%`}
                  <small>{t('msm.info.estimate')}</small>
                </span>
              </>
            )}
          </span>,
          document.querySelector('.cockpit--v2') ?? document.body,
        )}
    </span>
  );
}


/** Critical: act now. At risk: off its usual level or target, act or check soon. On track: nothing to do. */
type Status = 'all' | 'critical' | 'risk' | 'ok';
const STATUSES: Status[] = ['all', 'critical', 'risk', 'ok'];
/** One colour language for status everywhere: chips, row bars, attention cards, tags. */
const STATUS_TONE: Record<Exclude<Status, 'all'>, 'error' | 'warning' | 'info' | 'success'> = { critical: 'error', risk: 'warning', ok: 'success' };
const STATUS_ICON: Record<Status, 'dashboard' | 'flag' | 'trending' | 'checkCircle'> = { all: 'dashboard', critical: 'flag', risk: 'trending', ok: 'checkCircle' };
const EXTRA_BASE = ['nsfr', 'basket', 'refunds', 'forecast'];
/** Stores table columns of the MVP: one per tile, in the tiles' order (four live, then the nine key metrics with Avg basket size last). */
const MVP_COLS = ['late', 'unassigned', 'inprogress', 'pickers', 'successful', 'prep', 'assign', 'seamless', 'pfr', 'issues', 'fail', 'utr', 'basket'];
/** Info popover of each MVP column: the same definition as its tile. */
const MVP_INFO: Record<string, string> = { late: 'mvpLate', unassigned: 'mvpUnassigned', inprogress: 'mvpInprogress', pickers: 'mvpPickers', successful: 'mvpSuccessful', prep: 'mvpPrep', assign: 'mvpAssign', seamless: 'mvpSeamless', pfr: 'mvpPfr', issues: 'mvpIssues', fail: 'mvpFail', utr: 'mvpUtr', basket: 'mvpBasket' };
/** The four live columns show the current state; the others follow the list's time filter. */
const MVP_LIVE_COLS = ['late', 'unassigned', 'inprogress', 'pickers'];
const MVP_WIN_COLS = MVP_COLS.filter((k) => !MVP_LIVE_COLS.includes(k));
/** End Vision: the columns that always show the current state (the Live now KPIs); they carry the green dot and are set apart from the rest. */
const VIS_LIVE_COLS = ['late', 'unassigned', 'inprogress', 'pickers', 'idlepickers'];
/** End Vision: the columns that have a time-filter value; the others keep showing the current state. */
const VIS_WIN_COLS = ['successful', 'prep', 'assign', 'seamless', 'pfr', 'fail', 'utrratio'];
const MIN_COLS: string[] = ['assign', 'prep', 'awt', 'instore'];
const statusOf = (s: StoreRow): Exclude<Status, 'all'> => {
  const a = nextAction(s);
  return a === 'borrow' || a === 'riders' || a === 'escalate' || a === 'jira' ? 'critical' : a === 'staff' || a === 'watch' ? 'risk' : 'ok';
};

function useFmt() {
  const { t } = useTranslation();
  const min = (v: number) => t('msm.min', { v: v.toFixed(1) });
  const value = (s: StoreRow, k: SignalKey): string => {
    switch (k) {
      case 'late':
        return pct(s.late, 0);
      case 'assign':
        return min(s.assign);
      case 'unassigned':
        return String(s.unassigned);
      case 'prep':
        return min(prep(s));
      case 'pickers':
        return `${s.active}/${s.planned}`;
      case 'instore':
        return min(instore(s));
      case 'awt':
        return min(s.awt);
      case 'pfr':
        return pct(s.pfr);
      case 'fail':
        return pct(s.fail);
      case 'age':
        return t('msm.days', { n: s.age });
    }
  };
  return { t, min, value };
}

/** "18 stores live" pill, same pattern as the store view's "3 / 4 open" dropdown. */
function StoresLive({ stores, short }: { stores: StoreRow[]; short?: boolean }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDetailsElement>(null);
  const cities = [...new Set(stores.map((s) => s.zone))];
  return (
    <details ref={ref} className="pd-vendors msm-live-stores" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && ref.current?.removeAttribute('open')}>
      <summary className="pd-vendors__btn">
        {short ? t('msm.storesShort') : t('msm.storesLive', { n: stores.length })}
        <CapeIcon name="chevronDown" size={16} />
      </summary>
      <ul className="pd-vendors__list" aria-label={t('msm.storesLiveList')}>
        {cities.map((z) => (
          <li key={z}>
            <span>{t(`msm.zone.${z}`)}</span>
            <span className="pd-badge pd-badge--success">{stores.filter((s) => s.zone === z).length}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Multi-store view across many stores, in the Cape store-view layout (72:1672). Cape Version only. */
export function Monitoring({ dispatch, rationales }: { dispatch: Dispatch<Action>; rationales: boolean }) {
  const { t, min, value } = useFmt();
  const mvp = useMvp();
  const unit = t('msm.min', { v: '' }).trim();
  const [region, setRegion] = useState<RegionId>('mena');
  const [country, setCountry] = useState<CountryId>('ae');
  const [zone, setZone] = useState<Zone | 'all'>('all');
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [clusters, setClusters] = useState<string[]>([]);
  const [criticalOnly, setCriticalOnly] = useState(false);
  const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
  const [q, setQ] = useState('');
  const [ctxOn, setCtxOn] = useState(loadContext);
  const [ctxItems, setCtxItems] = useState<ContextItem[]>(loadItems);
  const [ctxEdit, setCtxEdit] = useState(false);
  const saveCtxItems = (v: ContextItem[]) => {
    saveItems(v);
    setCtxItems(v);
  };
  const [win, setWin] = useState<Win>('1h');
  // MVP time filter of the stores list (Today, Yesterday, 24 / 12 / 6 hours, last hour, this week); the End Vision keeps its own windows above.
  const [mvpWin, setMvpWin] = useState<MvpWin>('today');
  const [mvpCmp, setMvpCmp] = useState(true);
  // End Vision: time filter of the stores list; Last hour is the current behaviour.
  const [vWin, setVWin] = useState<MvpWin>('1h');
  // History range of Country performance: when set it replaces the time window (they are two groups of one choice).
  const [hist, setHist] = useState<HistRange | null>(null);
  const [histOpen, setHistOpen] = useState(false);
  const [base, setBase] = useState<Base>({ range: 'today', from: '', to: '' });
  const [tgStore, setTgStore] = useState(loadTargets);
  const [targetsOpen, setTargetsOpen] = useState(false);
  const upd = useUpdated();
  // Mock configuration: the saved targets of the selected country are written into the shared TARGET / CRITICAL / ALERT objects on every render.
  const tg = targetsFor(country, tgStore);
  applyTargets(tg);
  const setTg = (patch: Partial<CountryTargets> | null) => {
    const next = { ...tgStore };
    if (patch) next[country] = { ...(tgStore[country] ?? {}), ...patch };
    else delete next[country];
    saveTargets(next);
    setTgStore(next);
  };

  const market = COUNTRIES.find((c) => c.id === country)!;
  const inCountry = STORES.filter((s) => s.country === country);
  const scoped = inCountry.filter((s) => zone === 'all' || s.zone === zone).sort((a, b) => criticalCount(b) - criticalCount(a) || score(b) - score(a));
  const needle = q.trim().toLowerCase();
  const C = aggregate(scoped);
  const day = networkDay(scoped, C.active, C.planned);
  const issues = liveIssues(day.inProgress);
  const [chartMode, setChartMode] = useState<'orders' | 'units'>('orders');
  const layout = useLayoutPrefs();
  const perfKeys = layout.get('perf').filter((k) => k !== 'forecast' || country === 'ae');
  const cols = mvp ? MVP_COLS : layout.get('table');
  const sortKeys = mvp ? ['critical', 'name', ...cols] : ['critical', 'name', ...cols, 'vsyday'];
  // Store groups: the mock groups follow the city / area of each store. Empty selection = all groups.
  const clusterIds = [...new Set(scoped.map((s) => s.zone))];
  const inClusters = scoped.filter((s) => !clusters.length || clusters.includes(s.zone));
  // MVP: every store's key metrics for the list's time filter, from the same model as the tiles (so the columns add up to the Key metrics card).
  const sw = mvp ? mvpWin : vWin;
  const winCols = mvp ? MVP_WIN_COLS : VIS_WIN_COLS;
  // End Vision keeps the current-state values until a time filter other than Last hour is picked.
  const winOn = mvp || vWin !== '1h';
  const SM = new Map(winOn ? inClusters.map((s) => [s.id, mvpMetrics([s], day, sw, scoped)] as const) : []);
  const mvpBad = (s: StoreRow, k: string) => {
    const m = SM.get(s.id);
    if (!m) return badness(s, k);
    const o = Math.max(1, m.orders);
    switch (k) {
      case 'successful':
        return -m.successful;
      case 'prep':
        return m.prep;
      case 'assign':
        return m.assign;
      case 'seamless':
        return m.seamlessCount / o;
      case 'pfr':
        return m.pfrCount / o;
      case 'fail':
        return m.failCount / o;
      case 'issues':
        return m.issues;
      case 'utr':
      case 'utrratio':
        return -m.utr;
      case 'basket':
        return -m.basket;
      default:
        return badness(s, k);
    }
  };
  const effKey = sortKeys.includes(sort.key) ? sort : DEFAULT_SORT;
  const sortBy = (list: StoreRow[]) =>
    !winOn || !winCols.includes(effKey.key)
      ? sortStores(list, effKey)
      : [...list].sort((a, b) => (effKey.dir === 'worst' ? -1 : 1) * (mvpBad(a, effKey.key) - mvpBad(b, effKey.key)) || badness(b, 'critical') - badness(a, 'critical'));
  const rows = sortBy(inClusters.filter((s) => !statuses.length || statuses.includes(statusOf(s))).filter((s) => !criticalOnly || criticalCount(s) > 0).filter((s) => !needle || `${s.name} ${s.id}`.toLowerCase().includes(needle)));
  // The store level view is the Legacy one everywhere; App decides what renders for page 'overview'.
  const openStore = (id: string) => dispatch({ type: 'page', page: 'overview', warehouseId: id });
  const count = (st: Status) => (st === 'all' ? inClusters.length : inClusters.filter((s) => statusOf(s) === st).length);
  const statusChips: FilterChip[] = STATUSES.map((st) => ({ key: st, tone: st === 'all' ? 'all' : STATUS_TONE[st], icon: STATUS_ICON[st], label: t(`msm.status.${st}`), count: count(st) }));

  // Proactive alerts: derived from the same stores as the table (see domain/alerts.ts). Rows only inform and navigate.
  // "Show stores" in the alert details: applies the country scope to the stores list. It never scrolls the page.
  const showStores = () => {
    setZone('all');
    setStatuses([]);
    setQ('');
    setClusters([]);
    setCriticalOnly(false);
  };
  const feed = [...buildFeed(scoped, country), ...contextAlerts(country, ctxOn, ctxItems)];
  const unitOf = (k: AlertKpi, v: number) => (k === 'late' ? `${v.toFixed(v % 1 ? 1 : 0)}%` : k === 'pfr' ? `${v.toFixed(1)}%` : min(v));
  const alertRows: AlertRow[] = feed.map((a) => {
    const st = a.storeId ? byId(a.storeId) : null;
    const ctxItem = a.itemId ? ctxItems.find((x) => x.id === a.itemId) : undefined;
    const kpi = t(`msm.k.${a.kpi === 'pfrSystem' ? 'pfr' : a.kpi}`);
    const when = a.day === 0 ? (a.minutesAgo! < 60 ? t('msm.ago', { n: a.minutesAgo }) : t('msm.af.agoH', { n: Math.round(a.minutesAgo! / 60) })) : `${t(a.day === 1 ? 'msm.af.yesterday' : 'msm.af.twoDays')} ${a.at}`;
    let fact = '';
    if (a.state === 'recovered') fact = t('msm.af.f.recovered', { kpi, v: unitOf(a.kpi, a.value), h: a.hours });
    else if (a.state === 'context') fact = ctxItem?.message ?? '';
    else if (a.kpi === 'pfrSystem') fact = t('msm.af.f.pfrSystem', { kpi, n: a.stores, d: a.of });
    else if (a.state === 'trending') fact = t('msm.af.f.trending', { kpi, v: unitOf(a.kpi, a.value), thr: unitOf(a.kpi, a.threshold), m: a.etaMin });
    else if (a.kpi === 'late') fact = a.counts ? t('msm.af.f.late', { kpi, v: unitOf('late', a.value), n: a.counts.n, d: a.counts.d }) : t('msm.af.f.lateBare', { kpi, v: unitOf('late', a.value), thr: unitOf('late', a.threshold) });
    else if (a.kpi === 'pfr') fact = t('msm.af.f.pfr', { kpi, v: unitOf('pfr', a.value), u: unitOf('pfr', a.usual ?? a.threshold), n: a.counts?.n, d: a.counts?.d });
    else fact = [t(`msm.af.f.${a.kpi}`, { kpi, v: unitOf(a.kpi, a.value), thr: unitOf(a.kpi, a.threshold) }), a.unassigned ? t('msm.af.f.unassigned', { n: a.unassigned }) : ''].filter(Boolean).join(' · ');
    const d = a.delta;
    const dText = d === undefined || a.state === 'recovered' || a.state === 'context' ? undefined : `${d > 0 ? '+' : d < 0 ? '−' : ''}${a.kpi === 'late' || a.kpi === 'pfr' || a.kpi === 'pfrSystem' ? t('msm.pts', { v: Math.abs(d).toFixed(1) }) : t('msm.min', { v: Math.abs(d).toFixed(1) })} ${t('msm.af.vs')}`;
    return {
      key: a.key,
      state: a.state,
      group: a.state === 'context' ? 'context' : a.day === 0 ? 'today' : 'prev',
      tag: t(`msm.af.state.${a.state}`),
      time: a.day === 1 && a.state === 'critical' ? t('msm.af.openSince', { at: a.at }) : when,
      title: a.state === 'context' ? ctxItem?.title ?? '' : st ? st.name : t('msm.af.overall', { country: t(`msm.country.${country}`) }),
      fact,
      also: a.also?.length ? t('msm.af.f.also', { list: a.also.map((k) => t(`msm.k.${k}`)).join(', ') }) : undefined,
      delta: dText ? { text: dText, tone: Math.abs(d!) < 0.3 ? 'flat' : d! > 0 ? 'worse' : 'better', up: d! > 0 } : undefined,
      alert: a,
    };
  });

  const labelOf = (k: string) => (mvp && MVP_INFO[k] ? t(`msm.mvp.col.${k}`) : winOn && k === 'successful' ? t('msm.mvp.col.successful') : k === 'idlepickers' || k === 'utrratio' ? t(`msm.mvp.colx.${k}`) : k === 'seamless' ? t('msm.mvp.seamless') : EXTRA_BASE.includes(k) ? t(`msm.sec.${k}`) : t(`msm.k.${k}`, { defaultValue: METRIC[k]?.label ?? k }));
  const fmtM = (x: Metric, v: number) => (x.unit === 'pct' ? `${v.toFixed(v < 3 ? 2 : 1)}%` : x.unit === 'min' ? min(v) : x.unit === 'sec' ? `${v.toFixed(1)}s` : x.unit === 'count' ? String(Math.round(v)) : v.toFixed(v < 10 ? 1 : 0));
  let sparkNow = false;
  let histNow: { delta: number; good: 'low' | 'high' } | null = null;
  const O = windowOrders(win, C.orders, day, NOW_HOUR);
  const upd5 = <span className="msm-updated">{t('msm.updatedAt', { t: upd })}</span>;
  const tileLabel = (k: string) => (k === 'unassigned' ? t('msm.k.unassignedTile') : labelOf(k));
  type Opts = { count?: string; chips?: ReactNode; flag?: string; info?: ReactNode };
  const tile = (k: string, v: string, b: Band | 'neutral', target?: string, note?: string, o: Opts = {}) => {
    const hc = histNow;
    histNow = null;
    const hTone = !hc || Math.abs(hc.delta) < 0.3 ? 'flat' : (hc.delta > 0) === (hc.good === 'high') ? 'better' : 'worse';
    const spark = charts && sparkNow && k !== 'successful';
    // Secondary meta (deviation, target, order count) sits to the right of the value when the tile is wide enough and no sparkline competes for the space.
    const foots = (
      <>
        {o.count && <span className="msm-tile__foot msm-tile__count">{o.count}</span>}
        {note ? (
          <span className="msm-tile__foot">{note}</span>
        ) : (
          !mvp && (b !== 'neutral' || target) && (
            <span className="msm-tile__foot">
              {b !== 'neutral' && t(`msm.band.${b}`)}
              {target && ` · ${t('msm.target', { v: target })}`}
            </span>
          )
        )}
        {o.flag && !mvp && <span className="msm-tile__foot msm-tile__flag">{o.flag}</span>}
        {hc && hist && (
          <span className={`msm-tile__foot msm-hcmp msm-hcmp--${mvp ? 'flat' : hTone}`} data-tone={mvp ? undefined : hTone}>
            {hTone !== 'flat' && <CapeIcon name={hc.delta > 0 ? 'arrowUp' : 'arrowDown'} size={14} />}
            <b>{`${hc.delta > 0 ? '+' : hc.delta < 0 ? '−' : ''}${Math.abs(hc.delta).toFixed(1)}%`}</b>
            <small>{t('msm.hist.vs', { n: histDays(hist) })}</small>
          </span>
        )}
      </>
    );
    const head = (
      <>
        <span className="v2-stat__value">{v}</span>
        <span className="v2-stat__label msm-tile__label">
          {tileLabel(k)} <Info k={k} extra={o.info} />
        </span>
      </>
    );
    return (
    <div className={`v2-stat msm-tile msm-tile--${b}`} key={k}>
      {spark ? (
        <div className="msm-tile__row">
          <div className="msm-tile__text">
            {head}
            {foots}
          </div>
          <Sparkline seed={k} trend={(b === 'high' ? 'up' : b === 'mild' ? 'up' : b === 'exceeds' ? 'down' : 'flat') as Trend} tone={b === 'high' ? 'up' : b === 'mild' ? 'mild' : 'calm'} />
        </div>
      ) : (
        <div className="msm-tile__row msm-tile__row--side">
          <div className="msm-tile__text">{head}</div>
          <div className="msm-tile__meta">{foots}</div>
        </div>
      )}
      {o.chips}
    </div>
    );
  };
  const ordersOf = (n: number, d: number) => t('msm.cnt.of', { n: n.toLocaleString('en-US'), d: d.toLocaleString('en-US') });
  const COUNT_KEYS = ['slow', 'modified'];
  const succ = successful(day, C.fail, base);
  const cmpKind = base.range === 'today' ? 'today' : base.range === 'yesterday' ? 'yesterday' : 'period';
  const cmpFmt = (d: number) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d).toFixed(1)}%`;
  const cmpFull = (c: 'dod' | 'wow' | 'mom') => (base.range === 'today' ? t(`msm.succ.full.${c}`) : t(`msm.cmp.${cmpKind}.${c}`));
  // Successful orders: three cells (DoD, WoW, MoM) under the count. Full names on hover and keyboard focus; the same list sits in the "i".
  const chips = (
    <span className="msm-cmpstrip" role="group" aria-label={t('msm.k.successful')}>
      {(['dod', 'wow', 'mom'] as const).map((c) => {
        const d = succ[c];
        const tone = mvp || Math.abs(d) < 0.05 ? 'flat' : d > 0 ? 'better' : 'worse';
        return (
          <span key={c} className={`msm-cmpcell msm-cmpcell--${tone}`} tabIndex={0} data-tip={cmpFull(c)} aria-label={`${cmpFull(c)}: ${cmpFmt(d)}`}>
            <b>
              {d !== 0 && <CapeIcon name={d > 0 ? 'arrowUp' : 'arrowDown'} size={12} />}
              {cmpFmt(d)}
            </b>
            <small>{t(`msm.cmp.${c}`)}</small>
          </span>
        );
      })}
    </span>
  );
  const succRows = (
    <ul className="msm-info__rows">
      {(['dod', 'wow', 'mom'] as const).map((c) => (
        <li key={c}>
          <span>{base.range === 'today' ? t(`msm.succ.rows.${c}`) : t(`msm.cmp.${cmpKind}.${c}`)}</span>
          <b>{cmpFmt(succ[c])}</b>
        </li>
      ))}
    </ul>
  );

  const tileFor = (k: string, spark = false, perf = false) => {
    sparkNow = spark;
    histNow = null;
    const useHist = perf && hist ? hist : null;
    // History: the tile shows the weekly (7 d) or monthly (30 d, 60 d) average and its change versus the previous period of the same length.
    const sc = (key: string, v: number, good: 'low' | 'high' = 'low') => {
      if (useHist) {
        const h = histValue(key, v, useHist);
        histNow = { delta: h.delta, good };
        return h.v;
      }
      return perf ? inWindow(key, v, win, good) : v;
    };
    const D = useHist ? windowOrders('24h', C.orders, day, NOW_HOUR) * (histPeriod(useHist) === 'week' ? 7 : 30) : perf ? O : C.orders;
    switch (k) {
      case 'late': {
        const v = sc('late', C.late);
        return tile('late', pct(v), band(v, TARGET.late), pct(TARGET.late, 0), undefined, { count: ordersOf(countOf(v, D), D) });
      }
      case 'assign': {
        const v = sc('assign', C.assign);
        return tile('assign', min(v), band(v, TARGET.assign), min(TARGET.assign));
      }
      case 'unassigned':
        return tile('unassigned', String(C.unassigned), band(C.unassigned, Math.max(1, scoped.length) * TARGET.unassigned));
      case 'pickers':
        return tile('pickers', `${C.active}/${C.planned}`, C.active / Math.max(1, C.planned) < 0.9 ? 'mild' : 'meets');
      case 'prep': {
        const v = sc('prep', C.prep);
        return tile('prep', min(v), band(v, TARGET.instore * 0.75));
      }
      case 'instore': {
        const v = sc('instore', C.instore);
        return tile('instore', min(v), band(v, TARGET.instore), min(TARGET.instore));
      }
      case 'awt': {
        const v = sc('awt', C.awt);
        return tile('awt', min(v), band(v, TARGET.awt), min(TARGET.awt));
      }
      case 'pfr': {
        const v = sc('pfr', C.pfr);
        return tile('pfr', pct(v), band(v, TARGET.pfr), pct(TARGET.pfr, 0), undefined, { count: ordersOf(countOf(v, D), D) });
      }
      case 'fail': {
        const v = sc('fail', C.fail);
        return tile('fail', pct(v), band(v, TARGET.fail), pct(TARGET.fail, 0), undefined, { count: ordersOf(countOf(v, D), D) });
      }
      case 'inprogress':
        return tile('inprogress', day.inProgress.toLocaleString('en-US'), 'neutral', undefined, t('msm.net.onHold', { n: day.onHold }));
      case 'confirmed':
        return tile('confirmed', day.confirmed.toLocaleString('en-US'), 'neutral', undefined, t('msm.net.today'));
      case 'units':
        return tile('units', day.unitsDone.toLocaleString('en-US'), 'neutral', undefined, t('msm.net.today'));
      case 'successful':
        return tile('successful', succ.value.toLocaleString('en-US'), 'neutral', undefined, t(`msm.succNote.${base.range}`), { chips, info: succRows });
      case 'pending':
        return tile('pending', String(pendingApproval(C.orders, C.pfr)), 'neutral', undefined, t('msm.pendingNote'));
      case 'perpicker': {
        const v = C.orders / Math.max(1, C.active);
        const hot = v > FATIGUE_ORDERS_PER_PICKER;
        return tile('perpicker', v.toFixed(1), hot && !mvp ? 'mild' : 'neutral', undefined, t('msm.perPickerNote'), { flag: hot ? t('msm.fatigue', { n: FATIGUE_ORDERS_PER_PICKER }) : undefined });
      }
      case 'nsfr': {
        // Country nSFR is the order-weighted average of its stores, so it matches the Stores table.
        const gap0 = 100 - countryValue(METRIC.nsfr, scoped);
        const hv = useHist ? histValue('nsfr', gap0, useHist) : null;
        const nsfr = 100 - (hv ? hv.v : sc('nsfr', gap0));
        // Split of the orders that are not fully served: partial fulfilment and refunds, in proportion to their rates.
        const gap = countOf(100 - nsfr, D);
        const pfrS = sc('pfr', C.pfr);
        const a = Math.round((gap * pfrS) / (pfrS + SECONDARY.refunds));
        histNow = hv ? { delta: ((nsfr - (100 - hv.prev)) / (100 - hv.prev)) * 100, good: 'high' } : null;
        return tile('nsfr', `${nsfr.toFixed(1)}%`, nsfr >= TARGET.nsfr ? 'meets' : 'mild', pct(TARGET.nsfr, 0), undefined, { count: `${ordersOf(gap, D)} · ${t('msm.cnt.nsfr', { a, b: gap - a })}` });
      }
      case 'basket':
        return tile('basket', `${market.currency} ${market.basket.toLocaleString('en-US', { maximumFractionDigits: market.basket >= 1000 ? 0 : 2 })}`, 'neutral');
      case 'basketunits':
        return tile('basketunits', countryValue(METRIC.basketunits, scoped).toFixed(1), 'neutral');
      case 'refunds': {
        const v = sc('refunds', SECONDARY.refunds);
        return tile('refunds', pct(v), band(v, 1.5), pct(1.5), undefined, { count: ordersOf(countOf(v, D), D) });
      }
      case 'seamless': {
        // Same model as the MVP tile (partial, refunded, compensated or late orders, counted once), for the chosen time window.
        const M = mvpMetrics(scoped, day, win);
        return tile('seamless', pct((M.seamlessCount / Math.max(1, M.orders)) * 100), 'neutral', undefined, undefined, { count: ordersOf(M.seamlessCount, M.orders) });
      }
      case 'issues':
        return tile('issues', String(issues.reduce((n, i) => n + i.open, 0)), 'neutral', undefined, t('msm.issues.actioned', { m: issues.reduce((n, i) => n + i.actioned, 0) }));
      case 'idlepickers': {
        const L = mvpLive(scoped);
        return tile('idlepickers', `${L.idle} / ${L.active}`, 'neutral', undefined, t('msm.mvp.pickersNote', { n: L.idle + L.active }));
      }
      case 'utrratio':
        return tile('utrratio', mvpMetrics(scoped, day, win).utr.toFixed(1), 'neutral', undefined, t('msm.mvp.utrNote'));
      case 'forecast':
        return tile('forecast', `+${SECONDARY.vsForecast}%`, 'neutral');
      default: {
        const x = METRIC[k];
        const v = sc(k, countryValue(x, scoped), x.good);
        return tile(k, fmtM(x, v), metricBand(x, v), fmtM(x, x.target), undefined, COUNT_KEYS.includes(k) ? { count: ordersOf(countOf(v, D), D) } : {});
      }
    }
  };
  const sigLabel = labelOf;
  const sigHint = (k: string) => (METRIC[k] ? IA_ROWS.find((r) => r.metric === METRIC[k].ia)?.desc : Array.isArray(t(`msm.r.${k}`, { returnObjects: true })) ? (t(`msm.r.${k}`, { returnObjects: true }) as string[])[0] : undefined);
  const charts = useCharts();
  const blueprint = useBlueprint();
  const edit = (block: EditBlock, title: string) => mvp ? null : (
    <EditData block={block} title={title} selected={layout.get(block)} onChange={(keys) => layout.set(block, keys)} label={sigLabel} hint={sigHint} available={(k) => k !== 'forecast' || country === 'ae'} />
  );
  const mobile = useMobile();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [userView, setView] = useState<'list' | 'cards'>('list');
  const [autoCards, setAutoCards] = useState(false);
  const neededW = useRef(0);
  const view = autoCards && !mobile ? 'cards' : userView;
  const wrapRef = useRef<HTMLDivElement>(null);
  // Filtering shortens the list; hold the table's height so the page does not shrink and throw the scroll back up.
  const [holdH, setHoldH] = useState(0);
  const hold = () => setHoldH((h) => Math.max(h, wrapRef.current?.offsetHeight ?? 0));
  useEffect(() => setHoldH(0), [country, zone, region]);
  const activeFilters = Number(statuses.length > 0) + Number(clusters.length > 0) + Number(zone !== 'all') + Number(criticalOnly);
  const clearFilters = () => (hold(), setStatuses([]), setClusters([]), setZone('all'), setCriticalOnly(false));
  const toggleStatus = (k: string) => (hold(), setStatuses(k === 'all' ? [] : statuses.includes(k as Status) ? statuses.filter((x) => x !== k) : [...statuses, k as Status]));
  const effSort = sortKeys.includes(sort.key) ? sort : DEFAULT_SORT;
  const flip = (d: SortState['dir']) => (d === 'worst' ? 'best' : 'worst');
  const onSort = (k: string) => (hold(), setSort(effSort.key === k ? { key: k, dir: flip(effSort.dir) } : { key: k, dir: 'worst' }));
  const dirText = (k: string, d: SortState['dir']) => (k === 'name' ? t(d === 'worst' ? 'msm.sort.az' : 'msm.sort.za') : t(`msm.sort.${d}`));
  const dirDo = (k: string, d: SortState['dir']) => (k === 'name' ? t(d === 'worst' ? 'msm.sort.azDo' : 'msm.sort.zaDo') : t(`msm.sort.${d}Do`));
  const sortLabel = (k: string) => (k === 'critical' ? t('msm.sort.critical') : k === 'name' ? t('msm.sort.name') : k === 'vsyday' ? t('msm.col.vsyday') : labelOf(k));
  const clusterOptions = clusterIds.map((id) => {
    const n = scoped.filter((s) => s.zone === id).length;
    return { value: id, label: t('msm.cluster.opt', { city: t(`msm.zone.${id}`), n }), count: n };
  });
  const cnt = (n: number, d: number) => t('msm.cnt.short', { n: n.toLocaleString('en-US'), d: d.toLocaleString('en-US') });
  const vsView = (s: StoreRow) => {
    const v = vsYesterday(s);
    const flat = Math.abs(v.delta) < 0.3;
    const tone = flat ? 'flat' : v.delta > 0 ? 'worse' : 'better';
    const amount = Math.abs(v.delta).toFixed(1);
    const text = `${v.delta > 0 ? '+' : v.delta < 0 ? '−' : ''}${v.kpi === 'late' ? t('msm.pts', { v: amount }) : t('msm.min', { v: amount })}`;
    return (
      <span className={`msm-vs msm-vs--${tone}`} title={t('msm.vsYesterdayTip', { kpi: t(`msm.k.${v.kpi}`) })}>
        <span className="msm-vs__main">
          {!flat && <CapeIcon name={v.delta > 0 ? 'arrowUp' : 'arrowDown'} size={14} />}
          <b>{text}</b>
        </span>
        <small>{t(`msm.k.${v.kpi}`)}<span className="msm-vs__when"> · {t('msm.col.vsyday')}</span></small>
      </span>
    );
  };
  const ariaSort = (k: string): 'ascending' | 'descending' | 'none' => (effSort.key !== k ? 'none' : k === 'name' ? (effSort.dir === 'worst' ? 'ascending' : 'descending') : (effSort.dir === 'worst') !== lowerIsWorse(k) ? 'descending' : 'ascending');
  const sortBtn = (k: string, text: string) => (
    <button type="button" className={`msm-sort${effSort.key === k ? ' is-on' : ''}`} aria-label={`${t('msm.sort.by')}: ${text}${effSort.key === k ? `, ${dirText(k, effSort.dir)}` : ''}`} data-tip={effSort.key === k ? dirDo(k, flip(effSort.dir)) : dirDo(k, 'worst')} onClick={() => onSort(k)}>
      <span>{text}</span>
      <CapeIcon name={effSort.key !== k ? 'sort' : effSort.dir === 'worst' ? 'arrowDown' : 'arrowUp'} size={14} className="msm-sort__icon" />
    </button>
  );
  const statusOpts: StatusOpt[] | null = mvp || mobile ? null : statusChips.map((c) => ({ key: c.key, label: c.label, count: c.count, icon: c.icon, tone: c.tone }));
  const filterBar = (
    <>
      <StoresFilter
        statuses={statuses}
        statusOpts={statusOpts}
        onStatus={toggleStatus}
        clusters={clusters}
        clusterOpts={clusterOptions}
        onClusters={(v) => (hold(), setClusters(v))}
        critical={criticalOnly}
        onCritical={(v) => (hold(), setCriticalOnly(v))}
        active={activeFilters}
        onClear={clearFilters}
      />
      <StoresSort keys={sortKeys} label={sortLabel} sortKey={effSort.key} dir={effSort.dir} onKey={(k) => (hold(), setSort({ ...effSort, key: k }))} onDir={(d) => (hold(), setSort({ ...effSort, dir: d }))} isDefault={isDefaultSort(effSort)} onReset={() => (hold(), setSort(DEFAULT_SORT))} />
    </>
  );
  // The sticky table header sits exactly under the chips row: measure it instead of guessing its height.
  useLayoutEffect(() => {
    const el = mobile ? statusRef.current : headRef.current;
    const card = el?.parentElement;
    if (!el || !card) return;
    const set = () => card.style.setProperty('--msm-chips-h', `${el.getBoundingClientRect().height}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mobile]);

  // The list needs a minimum width. When the card is narrower, the stores switch to the cards view on their own (no sideways scroll), and back when there is room.
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || mobile) return;
    // Switching back needs a margin (a vertical scrollbar can appear or vanish with the layout and change the width by itself),
    // and a safety latch: if it flips more than 4 times in a second it stays where it is, so it can never loop.
    const MARGIN = 64;
    let flips: number[] = [];
    const flip = (to: boolean) => {
      const now = Date.now();
      flips = flips.filter((x) => now - x < 1000);
      if (flips.length >= 4) return;
      flips.push(now);
      setAutoCards(to);
    };
    const check = () => {
      if (wrap.dataset.view === 'list') {
        if (wrap.scrollWidth > wrap.clientWidth + 1) {
          neededW.current = wrap.scrollWidth;
          flip(true);
        }
      } else if (neededW.current && wrap.clientWidth >= neededW.current + MARGIN) flip(false);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [mobile, userView, rows.length, mvp, winOn]);

  // Cards view: each data point carries the green dot (live data) and the "i" (web only) inside its box
  const isLive = (k: string) => (mvp ? MVP_LIVE_COLS : VIS_LIVE_COLS).includes(k);
  // MVP: a divider sets the 4 live columns apart. In End Vision the columns are ordered by the user, so live and time-based ones can alternate: only the green dot marks the live ones there.
  const startsAfterLive = (k: string) => { const i = cols.indexOf(k); return mvp && i > 0 && !isLive(k) && isLive(cols[i - 1]); };
  const cellMeta = (k: string, td: ReactElement<{ children?: ReactNode; className?: string }>) => {
    const sep = startsAfterLive(k) ? `${td.props.className ? `${td.props.className} ` : ''}msm-sep` : td.props.className;
    if (view !== 'cards' && !mobile) return sep === td.props.className ? td : cloneElement(td, { className: sep });
    const live = isLive(k);
    return cloneElement(
      td,
      { className: sep },
      <span className="msm-cell__meta" key="meta" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
        {live && <i className="msm-th__live" tabIndex={0} data-tip={t('msm.mvp.liveDataTip', { t: upd })} aria-label={t('msm.mvp.liveDataTip', { t: upd })} />}
        {!mobile && <Info k={mvp ? MVP_INFO[k] : k} />}
      </span>,
      ...Children.toArray(td.props.children),
    );
  };

  const storesCard = (
            <section className="msm-card msm-card--hd">
              <CardHead
                headRef={headRef}
                title={<>{t('msm.ranking')} <Info k="ranking" /></>}
                meta={t('msm.storesN', { n: rows.length })}
                metaTip={mvp ? t('msm.mvp.storesNote') : t('msm.mvp.storesNoteVision')}
                mid={
                  !mobile && (
                    <label className="msm-searchbox msm-hd__search">
                      <CapeIcon name="search" size={16} />
                      <input type="search" className="msm-search" value={q} onChange={(e) => (hold(), setQ(e.target.value))} placeholder={t('msm.searchStores')} aria-label={t('msm.searchStores')} />
                    </label>
                  )
                }
              >
                {!mobile && filterBar}
                <MvpTime value={sw} onChange={mvp ? setMvpWin : setVWin} />
                {!mobile && (
                  <span className="msm-viewtoggle" role="group" aria-label={t('msm.ranking')}>
                    <IconButton className="msm-edit" data-tip={t('msm.viewList')} aria-label={t('msm.viewList')} aria-pressed={view === 'list'} disabled={autoCards && !mobile} onClick={() => (hold(), setView('list'))}>
                      <CapeIcon name="list" size={20} />
                    </IconButton>
                    <IconButton className="msm-edit" data-tip={t('msm.viewCards')} aria-label={t('msm.viewCards')} aria-pressed={view === 'cards'} onClick={() => (hold(), setView('cards'))}>
                      <CapeIcon name="layoutBlock" size={20} />
                    </IconButton>
                  </span>
                )}
                {edit('table', t('msm.ranking'))}
              </CardHead>
              {mobile && (
              <div className="msm-status" ref={statusRef}>
                {mobile && !searchOpen && !mvp && <FilterChips chips={statusChips} value="" values={statuses} onChange={toggleStatus} label={t('msm.filters.status')} />}
                {mobile && !searchOpen ? (
                  <IconButton className="msm-search-btn" aria-label={t('msm.searchStores')} title={t('msm.searchStores')} onClick={() => setSearchOpen(true)}>
                    <CapeIcon name="search" size={20} />
                  </IconButton>
                ) : (
                  <label className="msm-searchbox">
                    <CapeIcon name="search" size={16} />
                    <input type="search" className="msm-search" autoFocus={mobile} value={q} onChange={(e) => (hold(), setQ(e.target.value))} placeholder={t('msm.searchStores')} aria-label={t('msm.searchStores')} />
                    {mobile && (
                      <IconButton className="msm-search-close" aria-label={t('msm.drawer.close')} onClick={() => (setQ(''), setSearchOpen(false))}>
                        <CapeIcon name="close" size={16} />
                      </IconButton>
                    )}
                  </label>
                )}
              </div>
              )}
              {mobile && <div className="msm-toolbar--m">{filterBar}</div>}
              <div className="msm-table-wrap pd-table-scroll" data-view={view} ref={wrapRef} style={holdH ? { minHeight: holdH } : undefined}>
                <table className="msm-table" data-live={mvp ? MVP_LIVE_COLS.length : undefined}>
                  <thead>
                    <tr>
                      <th aria-sort={ariaSort('name')}>
                        <span className="msm-th">
                          {sortBtn('name', mvp ? t('msm.col.store') : `${t('msm.col.store')} · ${t('msm.col.deviation')}`)} {!mvp && <Info k="deviation" />} {!mvp && <Info k="age" />}
                        </span>
                      </th>
                      {cols.map((k) => (
                        <th key={k} aria-sort={ariaSort(k)} className={startsAfterLive(k) ? 'msm-sep' : undefined}>
                          <span className="msm-th msm-th--lead">
                            <span className="msm-th__lead">
                              {isLive(k) && (
                                <span className="msm-th__dotbox">
                                  <i className="msm-th__live" tabIndex={0} data-tip={t('msm.mvp.liveDataTip', { t: upd })} aria-label={t('msm.mvp.liveDataTip', { t: upd })} />
                                </span>
                              )}
                              <Info k={mvp ? MVP_INFO[k] : k} />
                            </span>
                            {sortBtn(k, `${labelOf(k)}${MIN_COLS.includes(k) || METRIC[k]?.unit === 'min' ? ` (${unit})` : ''}`)}
                          </span>
                        </th>
                      ))}
                      {!mvp && <th aria-sort={ariaSort('vsyday')}>
                        <span className="msm-th msm-th--lead">
                          <span className="msm-th__lead">
                            <Info k="vsyday" />
                          </span>
                          {sortBtn('vsyday', t('msm.col.vsyday'))}
                        </span>
                      </th>}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((s) => {
                      const d = deviation(s);
                      const L = storeLive(s);
                      return (
                        <tr
                          key={s.id}
                          className={`msm-row msm-row--${STATUS_TONE[statusOf(s)]}`}
                          tabIndex={0}
                          onClick={() => openStore(s.id)}
                          onKeyDown={(e) => e.key === 'Enter' && openStore(s.id)}
                        >
                          <td>
                            <span className="msm-store">
                              <span className="msm-store__name">
                                {!mvp && <span className={`msm-dot-status msm-dot-status--${STATUS_TONE[statusOf(s)]}`} title={t(`msm.status.${statusOf(s)}`)} />}
                                <b>{s.name}</b>
                                {s.age > 0 && !mvp && (
                                  <Tag size="small" status={cell(s, 'age') === 'high' ? 'error' : cell(s, 'age') === 'mild' ? 'warning' : 'neutral'} title={t('msm.daysLong', { n: s.age })}>
                                    {value(s, 'age')}
                                  </Tag>
                                )}
                              </span>
                              <span>
                                {t(`msm.zone.${s.zone}`)}
                              </span>
                              {!mvp && (
                              <span className={`msm-dev msm-dev--${d.tone}`} title={t('msm.vsCountry', { v: signed(d.country) })}>
                                {t('msm.vsUsualSig', { v: signed(d.usual), signal: t(`msm.sig.${d.signal}`) })}
                              </span>
                              )}
                            </span>
                          </td>
                          {cols.map((k, ci) => cellMeta(k, ((k, ci) => {
                            const wide = `${ci === cols.length - 1 && cols.length % 2 === 1 ? ' msm-cell--wide' : ''}${ci === cols.length - 1 && cols.length % 3 === 1 ? ' msm-cell--wide3' : ''}`;
                            const sm = winOn && winCols.includes(k) ? SM.get(s.id) : undefined;
                            if (sm) {
                              const o = Math.max(1, sm.orders);
                              const two = (main: string, sub: string) => (
                                <span className="msm-two">
                                  {main}
                                  <small className="msm-sub">{sub}</small>
                                </span>
                              );
                              return (
                                <td key={k} data-label={labelOf(k)} className={`msm-cell${wide}`}>
                                  {k === 'successful' && sm.successful.toLocaleString('en-US')}
                                  {k === 'prep' && sm.prep.toFixed(1)}
                                  {k === 'assign' && sm.assign.toFixed(1)}
                                  {k === 'seamless' && two(pct((sm.seamlessCount / o) * 100), cnt(sm.seamlessCount, sm.orders))}
                                  {k === 'pfr' && two(pct((sm.pfrCount / o) * 100), cnt(sm.pfrCount, sm.orders))}
                                  {k === 'issues' && two(sm.issues.toLocaleString('en-US'), t('msm.mvp.issuesNote', { p: sm.issueRate.toFixed(1) }))}
                                  {k === 'fail' && two(pct((sm.failCount / o) * 100), cnt(sm.failCount, sm.orders))}
                                  {(k === 'utr' || k === 'utrratio') && sm.utr.toFixed(1)}
                                  {k === 'basket' && sm.basket.toFixed(1)}
                                </td>
                              );
                            }
                            if (k === 'seamless' || k === 'utrratio') {
                              const g = storeSeamless(s);
                              return (
                                <td key={k} data-label={labelOf(k)} className={`msm-cell${wide}`}>
                                  {k === 'seamless' ? (
                                    <span className="msm-two">
                                      {pct(g.rate)}
                                      <small className="msm-sub">{cnt(g.n, g.of)}</small>
                                    </span>
                                  ) : (
                                    (s.active / Math.max(0.1, s.idle + 0.2 * s.active)).toFixed(1)
                                  )}
                                </td>
                              );
                            }
                            if ((mvp && k === 'pickers') || k === 'idlepickers') {
                              return (
                                <td key={k} data-label={labelOf(k)} className={`msm-cell${wide}`}>
                                  {`${s.idle} / ${s.active}`}
                                </td>
                              );
                            }
                            if (METRIC[k]) {
                              const x = METRIC[k];
                              const v = storeValue(x, s);
                              return (
                                <td key={k} data-label={labelOf(k)} className={`msm-cell msm-cell--${metricBand(x, v)}${wide}`}>
                                  {k === 'nsfr' ? (
                                    <span className="msm-two">
                                      {fmtM(x, v)}
                                      <small className="msm-sub">{cnt(countOf(100 - v, s.orders), s.orders)}</small>
                                    </span>
                                  ) : x.unit === 'min' ? (
                                    v.toFixed(1)
                                  ) : (
                                    fmtM(x, v)
                                  )}
                                </td>
                              );
                            }
                            if (k === 'inprogress' || k === 'pending' || k === 'issues' || k === 'perpicker' || k === 'successful') {
                              const hot = k === 'perpicker' && fatigued(s) && !mvp;
                              return (
                                <td key={k} data-label={labelOf(k)} className={`msm-cell${hot ? ' msm-cell--mild' : ''}${wide}`} title={k === 'successful' ? (['dod', 'wow', 'mom'] as const).map((c) => `${t(`msm.succ.full.${c}`)}: ${cmpFmt(L[c])}`).join('\n') : undefined}>
                                  <span className="msm-two">
                                    {k === 'inprogress' && (
                                      <>
                                        {L.inProgress}
                                        <small className="msm-sub">{t('msm.net.onHold', { n: L.onHold })}</small>
                                      </>
                                    )}
                                    {k === 'pending' && (
                                      <>
                                        {L.pending}
                                        <small className="msm-sub">{t('msm.pendingOf', { n: L.pfrCount })}</small>
                                      </>
                                    )}
                                    {k === 'issues' && (
                                      <>
                                        {L.issues.open}
                                        <small className="msm-sub">{t('msm.issues.actioned', { m: L.issues.actioned })}</small>
                                      </>
                                    )}
                                    {k === 'perpicker' && (
                                      <>
                                        {L.perPicker.toFixed(1)}
                                        {hot && <small>{t('msm.fatigueShort')}</small>}
                                      </>
                                    )}
                                    {k === 'successful' && L.successful.toLocaleString('en-US')}
                                  </span>
                                </td>
                              );
                            }
                            const c = cell(s, k as SignalKey);
                            return (
                              <td key={k} data-label={labelOf(k)} className={`msm-cell msm-cell--${k === 'pickers' && cell(s, 'unassigned') === 'high' ? 'high' : c}${wide}`}>
                                {k === 'age' ? (
                                  <Tag size="small" status={c === 'high' ? 'error' : c === 'mild' ? 'warning' : 'neutral'} title={t('msm.daysLong', { n: s.age })}>
                                    {value(s, k)}
                                  </Tag>
                                ) : MIN_COLS.includes(k) ? (
                                  (k === 'assign' ? s.assign : k === 'prep' ? prep(s) : k === 'instore' ? instore(s) : s.awt).toFixed(1)
                                ) : k === 'pickers' ? (
                                  <span className="msm-two">
                                    {value(s, k)}
                                    <small className={`msm-cell--${cell(s, 'unassigned')}`}>
                                      {t('msm.waiting', { n: s.unassigned })}
                                    </small>
                                  </span>
                                ) : k === 'late' || k === 'pfr' ? (
                                  <span className="msm-two">
                                    {value(s, k)}
                                    <small className="msm-sub">{cnt(k === 'late' ? countOf(s.late, s.orders) : L.pfrCount, s.orders)}</small>
                                  </span>
                                ) : (
                                  value(s, k as SignalKey)
                                )}
                                {charts && !mvp && (k === 'late' || k === 'assign' || k === 'awt') && <Bullet value={k === 'late' ? s.late : k === 'assign' ? s.assign : s.awt} target={TARGET[k]} />}
                              </td>
                            );
                          })(k, ci)))}
                          {!mvp && <td className="msm-cell-vs">{vsView(s)}</td>}
                        </tr>
                      );
                    })}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={cols.length + (mvp ? 1 : 2)} className="msm-empty">
                          {t('msm.noStores')}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
  );

  if (blueprint) return <Blueprint />;

  return (
    <RationalesOn.Provider value={rationales}>
      <div className="msm">
        <header className="v2-page-header">
          <h1 className="v2-page-header__title">
            {t('msm.title')}
            <Tag status={mvp ? 'info' : 'neutral'} className="msm-tier">
              {mvp ? 'MVP' : 'End Vision'}
            </Tag>
          </h1>
          <div className="v2-page-header__actions">
            <span className="msm-fresh">{t('msm.updatedAt', { t: upd })}</span>
            <StoresLive stores={scoped} short={mobile} />
            {!mvp && <DateControl base={base} setBase={setBase} />}
            <Button variant="secondary" status="inverse" size="medium" className="v2-pill v2-help" aria-label={t('v2.help')} startIcon={<img src={helpCircle} alt="" />}>
              {t('v2.help')}
            </Button>
            {mvp && <Button variant="secondary" status="inverse" size="medium" className={`v2-pill v2-pill--icon msm-cmptip${mvpCmp ? ' is-on' : ''}`} aria-label={t('msm.mvp.cmpToggle')} data-tip={t(mvpCmp ? 'msm.mvp.cmpTipOn' : 'msm.mvp.cmpTipOff')} aria-pressed={mvpCmp} onClick={() => setMvpCmp(!mvpCmp)} startIcon={<CapeIcon name="trending" size={24} />} />}
            {!mvp && <Button variant="secondary" status="inverse" size="medium" className={`v2-pill v2-pill--icon${targetsOpen ? ' is-on' : ''}`} aria-label={t('msm.targets.button')} title={t('msm.targets.button')} aria-haspopup="dialog" onClick={() => setTargetsOpen(true)} startIcon={<CapeIcon name="target" size={24} />} />}
            {!mvp && <Button variant="secondary" status="inverse" size="medium" className={`v2-pill v2-pill--icon${filtersOpen ? ' is-on' : ''}`} aria-label={t('msm.filters.title')} aria-pressed={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)} startIcon={<CapeIcon name="filter" size={24} />} />}
            {!mobile && <Button variant="secondary" status="inverse" size="medium" className="v2-pill v2-pill--icon" aria-label={t('v2.notifications')} startIcon={<img src={notifications} alt="" />} />}
            <Avatar size="large" initials="A" className="v2-avatar" />
          </div>
        </header>

        {filtersOpen && !mvp && (
        <div className="msm-scope" role="group" aria-label={t('msm.scope.region')}>
          <Select
            className="msm-scope__select"
            wrapperClassName="msm-scope__sel"
            aria-label={t('msm.scope.region')}
            value={region}
            onChange={(v) => {
              setRegion(v as RegionId);
              setCountry(COUNTRIES.find((c) => c.region === v)!.id);
              setZone('all');
              setStatuses([]);
              setClusters([]);
            }}
            options={REGIONS.map((rg) => ({ value: rg, label: `${t('msm.scope.region')}: ${t(`msm.region.${rg}`)}` }))}
          />
          <Select
            className="msm-scope__select"
            wrapperClassName="msm-scope__sel"
            aria-label={t('msm.scope.country')}
            value={country}
            onChange={(v) => {
              setCountry(v as CountryId);
              setZone('all');
              setClusters([]);
            }}
            options={COUNTRIES.filter((c) => c.region === region).map((c) => ({ value: c.id, label: `${t('msm.scope.country')}: ${t(`msm.country.${c.id}`)}` }))}
          />
          <Select
            className="msm-scope__select"
            wrapperClassName="msm-scope__sel"
            aria-label={t('msm.scope.zone')}
            value={zone}
            onChange={(v) => {
              setZone(v as Zone | 'all');
            }}
            options={[{ value: 'all', label: `${t('msm.scope.zone')}: ${t('msm.scope.all')}` }, ...market.zones.map((z) => ({ value: z, label: `${t('msm.scope.zone')}: ${t(`msm.zone.${z}`)}` }))]}
          />
          <Info k="scope" />
        </div>
        )}

        {mvp ? (
          <div className="msm-layout msm-layout--solo">
            <MvpOverview scoped={scoped} day={day} mobile={mobile} win={mvpWin} onWin={setMvpWin} cmp={mvpCmp} info={(k) => <Info k={k} />}>
              {storesCard}
            </MvpOverview>
          </div>
        ) : (
        <>
        {!mvp && <NewsBanner items={ctxItems} info={(k) => <Info k={k} />} onEdit={() => setCtxEdit(true)} />}
        {ctxEdit && !mvp && <ContextDrawer items={ctxItems} onChange={saveCtxItems} onClose={() => (setCtxEdit(false), window.setTimeout(() => document.querySelector<HTMLElement>('.msm-news__edit, .msm-ctxedit .msm-edit')?.focus(), 0))} />}

        <div className={`msm-layout${mvp ? " msm-layout--solo" : ""}`}>
          <div className="msm-main">
            <section className="msm-card msm-card--hd msm-strip">
              <CardHead title={<>{t('msm.liveNow')} <span className="msm-liveDot"><Indicator status="success" size="small" /></span> <Info k="kpis" /></>} meta={t('msm.meta.live')} metaTip={t('msm.liveNote', { every: t('msm.liveEvery') })}>
                {edit('live', t('msm.liveNow'))}
              </CardHead>
              <div className="v2-stats">{layout.get('live').map((k) => tileFor(k, true))}</div>
            </section>

            <div className="msm-issues-row">
              <section className="msm-card msm-card--hd msm-issues">
                <CardHead title={<>{t('msm.issues.title')} <Info k="issues" /></>}>
                  <Tag size="small" status="neutral" className="msm-hd__tag">{t('msm.issues.total', { n: issues.reduce((n, i) => n + i.open, 0), m: issues.reduce((n, i) => n + i.actioned, 0) })}</Tag>
                </CardHead>
                <div className="msm-grid msm-grid--issues">
                  {issues.map((i) => (
                    <div key={i.key} className="v2-stat msm-tile" role="group" aria-label={`${t(`msm.issues.${i.key}`)}: ${t('msm.issues.row', { n: i.open, m: i.actioned })}`}>
                      <div className="msm-tile__row">
                        <div className="msm-tile__text">
                          <span className="v2-stat__value">{i.open}</span>
                          <span className="v2-stat__label msm-tile__label">{t(`msm.issues.${i.key}`)}</span>
                          <span className="msm-tile__foot">{t('msm.issues.actioned', { m: i.actioned })}</span>
                        </div>
                      </div>
                      <span className="msm-tile__bar" aria-hidden="true">
                        <i style={{ width: `${i.open ? Math.round((i.actioned / i.open) * 100) : 0}%` }} />
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="msm-card msm-card--hd">
                <CardHead
                  title={<>{t('msm.countryPerf')} <Info k="instore" /></>}
                  meta={hist ? t('msm.meta.hist', { period: t(`msm.hist.period.${histPeriod(hist)}`), n: histDays(hist) }) : t('msm.meta.perf', { n: O.toLocaleString('en-US'), win: t(`msm.winLabel.${win}`) })}
                  metaTip={hist ? t('msm.hist.note', { period: t(`msm.hist.period.${histPeriod(hist)}`), n: histDays(hist) }) : t('msm.weightedW', { n: O.toLocaleString('en-US'), win: t(`msm.winLabel.${win}`) })}
                >
                  <PerfFilter win={win} hist={hist} onWin={(w) => (setHist(null), setWin(w))} onHist={(r) => setHist(r)} />
                  {!mvp && (
                    <IconButton className="msm-edit" data-tip={t('msm.hist.button')} aria-label={t('msm.hist.button')} aria-haspopup="dialog" onClick={() => setHistOpen(true)}>
                      <CapeIcon name="history" size={20} />
                    </IconButton>
                  )}
                  {edit('perf', t('msm.countryPerf'))}
                </CardHead>
                <div className={`msm-grid${perfKeys.length > 6 ? ' msm-grid--4' : ''}`}>{perfKeys.map((k) => tileFor(k, false, true))}</div>
              </section>
            </div>

            <div className="msm-pair">
              <section className="msm-card msm-card--hd msm-chartcard">
                <CardHead title={<>{t('msm.net.ordersTitle')} <Info k="ordersChart" /></>} meta={t('msm.meta.orders')} metaTip={t('msm.net.ordersNote')}>
                  <span className="msm-seg" role="tablist" aria-label={t('msm.net.ordersTitle')}>
                    {(['orders', 'units'] as const).map((m) => (
                      <button key={m} type="button" role="tab" aria-selected={chartMode === m} className={chartMode === m ? 'is-on' : undefined} onClick={() => setChartMode(m)}>
                        {t(`msm.net.${m}`)}
                      </button>
                    ))}
                  </span>
                </CardHead>
                <OrdersUnitsChart day={day} mode={chartMode} />
              </section>
              <section className="msm-card msm-card--hd msm-chartcard">
                <CardHead title={<>{t('msm.net.pickersTitle')} <Info k="pickersChart" /></>} meta={t('msm.meta.pickers')} metaTip={t('msm.net.pickersNote')}>
                  <span className="msm-avgs">
                    <span>
                      {t('msm.net.avg10')}: <b>{day.pickers.avg10}</b>
                    </span>
                    <span>
                      {t('msm.net.avg60')}: <b>{day.pickers.avg60}</b>
                    </span>
                  </span>
                </CardHead>
                <PickersChart day={day} />
              </section>
            </div>

            <MetricGraphCard scoped={scoped} day={day} info={(k) => <Info k={k} />} win={vWin} onWin={setVWin} />

            {storesCard}
          </div>

          {!mvp && <AttentionPanel
            title={t('msm.attention')}
            titleAddon={<Info k="alerts" />}
            note={<>{t('msm.af.note')} {upd5}</>}
            empty={t('msm.noAttention')}
            rows={alertRows}
            detail={(row, close) => (
              <AlertDrawer
                alert={row.alert}
                row={row}
                item={row.alert.itemId ? ctxItems.find((x) => x.id === row.alert.itemId) : undefined}
                unit={unitOf}
                countryName={t(`msm.country.${country}`)}
                onClose={close}
                onOpenStore={row.alert.storeId ? () => (close(), openStore(row.alert.storeId!)) : undefined}
                onShowStores={() => (close(), showStores())}
              />
            )}
            concepts={CONCEPT_ALERTS.map((c) => { const x = t(`msm.af.cx.${c}`, { returnObjects: true }) as string[]; return { key: c, title: x[0], fact: x[1] }; })}
            context={{ onEdit: () => setCtxEdit(true), on: (ty) => contextOn(ctxOn, ty), onChange: (ty, v) => { const n = { ...ctxOn, [ty]: v }; saveContext(n); setCtxOn(n); } }}
          />}
        </div>

        </>
        )}

        {histOpen && !mvp && <HistoryDrawer onClose={() => setHistOpen(false)} scoped={scoped} C={C} info={(k) => <Info k={k} />} />}

        {targetsOpen && (
          <Drawer
            title={`${t('msm.targets.title')} · ${t(`msm.country.${country}`)}`}
            onClose={() => setTargetsOpen(false)}
            footer={
              <>
                <Button variant="secondary" size="medium" onClick={() => setTg(null)}>
                  {t('msm.targets.reset')}
                </Button>
                <Button variant="primary" size="medium" onClick={() => setTargetsOpen(false)}>
                  {t('msm.targets.done')}
                </Button>
              </>
            }
          >
            <TargetsForm value={tg} def={defaultTargets(country)} onChange={setTg} unit={unit} />
          </Drawer>
        )}

      </div>
    </RationalesOn.Provider>
  );
}

const TARGET_ROWS: { key: keyof CountryTargets; unit: 'pct' | 'min'; step: number }[] = [
  { key: 'late', unit: 'pct', step: 0.5 },
  { key: 'assignTarget', unit: 'min', step: 0.5 },
  { key: 'assignAlert', unit: 'min', step: 0.5 },
  { key: 'awtTarget', unit: 'min', step: 0.5 },
  { key: 'awtAlert', unit: 'min', step: 0.5 },
  { key: 'instore', unit: 'min', step: 1 },
  { key: 'pfr', unit: 'pct', step: 0.5 },
  { key: 'fail', unit: 'pct', step: 0.5 },
  { key: 'nsfr', unit: 'pct', step: 0.5 },
];

/** Mock per-country configuration of targets and alert thresholds; edits apply at once and are saved in the browser. */
function TargetsForm({ value, def, onChange, unit }: { value: CountryTargets; def: CountryTargets; onChange: (p: Partial<CountryTargets>) => void; unit: string }) {
  const { t } = useTranslation();
  return (
    <div className="msm-targets">
      <p className="msm-targets__mock">{t('msm.targets.mock')}</p>
      <ul className="msm-targets__list">
        {TARGET_ROWS.map((r) => (
          <li key={r.key} className="msm-targets__row">
            <label htmlFor={`tg-${r.key}`}>{t(`msm.targets.${r.key}`)}</label>
            <span className="msm-targets__field">
              <input id={`tg-${r.key}`} type="number" min={0} step={r.step} className="msm-targets__input" value={value[r.key]} onChange={(e) => e.target.value !== '' && onChange({ [r.key]: Math.max(0, Number(e.target.value)) })} />
              <small>{r.unit === 'pct' ? '%' : unit}</small>
            </span>
            <small className="msm-targets__def">{`${r.unit === 'pct' ? `${def[r.key]}%` : `${def[r.key]} ${unit}`}`}</small>
          </li>
        ))}
      </ul>
      <p className="msm-targets__owner">{t('msm.targets.owner')}</p>
    </div>
  );
}
