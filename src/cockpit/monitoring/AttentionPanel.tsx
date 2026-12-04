import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { IconButton } from '../../cape/IconButton';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Tag } from '../../cape/Tag';
import { Button } from '../../cape/Button';
import { CapeIcon } from '../legacy/icons';
import { useMobile } from '../v2/useMobile';
import { useMvp } from '../tier';
import type { AlertState, ContextType, FeedAlert } from '../../domain/alerts';
import { CONCEPT_ALERTS, CONTEXT_TYPES } from '../../domain/alerts';
import { FilterChips } from './FilterChips';
import type { FilterChip } from './FilterChips';
import './monitoring.css';

export type AlertGroup = 'today' | 'context' | 'prev';
export interface AlertRow {
  key: string;
  state: AlertState;
  group: AlertGroup;
  tag: string;
  time: string;
  title: string;
  fact: string;
  also?: string;
  delta?: { text: string; tone: 'worse' | 'better' | 'flat'; up: boolean };
  /** Source alert and display data for the details drawer. */
  alert: FeedAlert;
}

const TAG: Record<AlertState, 'error' | 'warning' | 'success' | 'info'> = { critical: 'error', trending: 'warning', recovered: 'success', context: 'info' };

/** Small popover with a toggle per informational alert type; End Vision only. */
function ContextEdit({ on, onChange, onEdit }: { on: (t: ContextType) => boolean; onChange: (t: ContextType, v: boolean) => void; onEdit?: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <span className="msm-multi msm-ctxedit" ref={root}>
      <IconButton className="msm-edit" aria-label={t('msm.af.edit')} data-tip={t('msm.af.edit')} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}>
        <CapeIcon name="edit" size={20} />
      </IconButton>
      {open && (
        <div className="msm-multi__pop msm-ctxedit__pop" role="group" aria-label={t('msm.af.editTitle')}>
          <b className="msm-ctxedit__title">{t('msm.af.editTitle')}</b>
          {CONTEXT_TYPES.map(({ type, concept, mock }) => (
            <label key={type} className={`msm-multi__row msm-ctxedit__row${concept ? ' is-disabled' : ''}`}>
              <span className="msm-ctxedit__name">
                {t(`msm.af.type.${type}`)}
                {concept && <Tag size="small" status="neutral">{t('msm.af.concept')}</Tag>}
                {mock && <Tag size="small" status="neutral">{t('msm.ctx.mock')}</Tag>}
              </span>
              <input type="checkbox" role="switch" className="msm-switch" checked={concept ? CONCEPT_ALERTS.includes(type) : on(type)} disabled={concept} onChange={(e) => onChange(type, e.target.checked)} />
            </label>
          ))}
          {onEdit && (
            <Button size="small" variant="secondary" status="inverse" className="msm-ctxedit__more" onClick={() => (setOpen(false), onEdit())}>
              {t('msm.ctx.edit')}
            </Button>
          )}
        </div>
      )}
    </span>
  );
}

/**
 * Alerts column (Figma 72:1672) of Multi-Store Monitoring. Proactive and informative: no actions, every row opens the store or the stores list.
 * It fills the visible height of the cockpit frame, scrolls inside itself, collapses to a rail
 * and opens again with its own arrow. On phones it is a bottom sheet.
 */
export function AttentionPanel({ title, titleAddon, note, rows, empty, context, concepts, detail, side = 'end' }: { side?: 'start' | 'end'; /** Details drawer of the open row; the panel keeps the open state and gives focus back to the row on close. */ detail?: (row: AlertRow, close: () => void) => ReactNode; concepts?: { key: string; title: string; fact: string }[]; title: string; titleAddon?: ReactNode; note?: ReactNode; rows: AlertRow[]; empty: string; context?: { onEdit?: () => void; on: (t: ContextType) => boolean; onChange: (t: ContextType, v: boolean) => void } }) {
  const { t } = useTranslation();
  const mobile = useMobile();
  const mvp = useMvp();
  const [sheet, setSheet] = useState(false);
  const [sev, setSev] = useState<AlertState | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  // Phone sheet: focus moves into it on open and back to the Alerts button on close; Escape closes it (the details drawer closes first)
  useEffect(() => {
    if (!sheet) return;
    sheetRef.current?.focus();
    const fab = fabRef.current;
    return () => fab?.focus();
  }, [sheet]);
  useEffect(() => {
    if (!sheet || openKey) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setSheet(false);
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [sheet, openKey]);
  const close = useCallback(() => {
    setOpenKey(null);
    window.setTimeout(() => trigger.current?.focus(), 0);
  }, []);
  // MVP shows the state of the metrics only: Critical now, Trending and, in Previous days, Recovered. Context and concepts are End Vision.
  const live = mvp ? rows.filter((r) => r.state === 'critical' || r.state === 'trending' || (r.state === 'recovered' && r.group === 'prev')) : rows;
  const countOf = (st: AlertState) => live.filter((c) => c.state === st).length;
  // A hidden Context type can leave its chip selected: fall back to All.
  const sevOn = sev === 'context' && !live.some((c) => c.state === 'context') ? null : sev;
  const shown = sevOn ? live.filter((c) => c.state === sevOn) : live;
  const openN = countOf('critical') + countOf('trending');
  const [collapsed, setCollapsed] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const set = setCollapsed;

  useLayoutEffect(() => {
    const el = ref.current;
    const scroller = el?.closest('.cockpit') as HTMLElement | null;
    if (mobile || !el || !scroller) return;
    const gap = 16;
    scroller.style.overflowAnchor = 'none';
    const fit = () => {
      const sr = scroller.getBoundingClientRect();
      const top = Math.max(el.getBoundingClientRect().top, sr.top + gap);
      el.style.height = `${Math.max(240, sr.bottom - gap - top)}px`;
    };
    // The panel only follows the page height; it opens and closes with its own arrow, never by scrolling.
    const onScroll = fit;
    fit();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', fit);
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', fit);
    };
  }, [mobile]);

  const row = (c: AlertRow) => (
    <li key={c.key}>
      <button type="button" className={`msm-arow msm-arow--${c.state}`} aria-haspopup="dialog" onClick={(e) => ((trigger.current = e.currentTarget), setOpenKey(c.key))}>
        <span className="msm-arow__head">
          <Tag size="small" status={mvp ? 'neutral' : TAG[c.state]}>
            {c.tag}
          </Tag>
          <span className="msm-arow__time">{c.time}</span>
        </span>
        <b className="msm-arow__title">{c.title}</b>
        <span className="msm-arow__fact">{c.fact}</span>
        {c.also && <span className="msm-arow__fact msm-arow__fact--also">{c.also}</span>}
        {c.delta && (
          <span className={`msm-arow__dod msm-arow__dod--${c.delta.tone}`}>
            {c.delta.tone !== 'flat' && <CapeIcon name={c.delta.up ? 'arrowUp' : 'arrowDown'} size={14} />}
            {c.delta.text}
          </span>
        )}
      </button>
    </li>
  );
  const groups: { id: string; label: string; items: AlertRow[]; sub?: boolean }[] = [
    { id: 'today', label: t('msm.af.today'), items: shown.filter((r) => r.group === 'today') },
    { id: 'context', label: t('msm.af.context'), items: shown.filter((r) => r.group === 'context'), sub: true },
    { id: 'prev', label: t('msm.af.prev'), items: shown.filter((r) => r.group === 'prev') },
  ];
  const list = (
    <>
      {groups.filter((g) => g.items.length).map((g) => {
        return (
          <li key={g.id} className="msm-agroup" role="presentation">
            <h3 className={`msm-agroup__head${g.sub ? ' msm-agroup__head--sub' : ''}`}>{g.label}</h3>
            <ul className="msm-agroup__list">{g.items.map(row)}</ul>
          </li>
        );
      })}
      {!mvp && !sevOn && concepts && concepts.length > 0 && (
        <li className="msm-agroup" role="presentation">
          <h3 className="msm-agroup__head msm-agroup__head--sub">{t('msm.af.conceptGroup')}</h3>
          <ul className="msm-agroup__list">
            {concepts.map((c) => (
              <li key={c.key}>
                <div className="msm-arow msm-arow--concept" aria-disabled="true">
                  <span className="msm-arow__head">
                    <Tag size="small" status="neutral">{t('msm.af.concept')}</Tag>
                  </span>
                  <b className="msm-arow__title">{c.title}</b>
                  <span className="msm-arow__fact">{c.fact}</span>
                </div>
              </li>
            ))}
          </ul>
        </li>
      )}
      {shown.length === 0 && <li className="msm-attention__note">{empty}</li>}
    </>
  );

  const hasCtx = !mvp && rows.some((r) => r.state === 'context');
  const chips: FilterChip[] = [
    { key: 'all', tone: 'all', icon: 'dashboard', label: t('msm.status.all'), count: live.length },
    { key: 'critical', tone: 'error', icon: 'flag', label: t('msm.af.state.critical'), count: countOf('critical') },
    { key: 'trending', tone: 'warning', icon: 'trending', label: t('msm.af.state.trending'), count: countOf('trending') },
    ...(mvp ? [] : [{ key: 'recovered', tone: 'success', icon: 'checkCircle', label: t('msm.af.state.recovered'), count: countOf('recovered') } as FilterChip]),
    ...(hasCtx ? [{ key: 'context', tone: 'info', icon: 'info', label: t('msm.af.state.context'), count: countOf('context') } as FilterChip] : []),
  ];
  const legend = (
    <div className="msm-atb">
      <FilterChips chips={chips} value={sevOn ?? 'all'} onChange={(k) => setSev(k === 'all' ? null : (k as AlertState))} label={t('msm.af.filter')} />
    </div>
  );
  const edit = !mvp && context ? <ContextEdit {...context} /> : null;

  const openRow = openKey && detail ? rows.find((r) => r.key === openKey) : undefined;
  // Portalled like the other popovers so the sticky side column never traps it.
  const drawer = openRow && detail ? createPortal(detail(openRow, close), document.querySelector('.cockpit--v2') ?? document.body) : null;

  if (mobile)
    return (
      <>
        <button type="button" className="msm-fab" ref={fabRef} aria-expanded={sheet} onClick={() => setSheet(!sheet)}>
          <span>{title}</span>
          <span className="msm-fab__n">{openN}</span>
        </button>
        {sheet && (
          <>
            <div className="msm-sheet-backdrop" onClick={() => setSheet(false)} aria-hidden />
            <section className="msm-sheet" role="dialog" aria-label={title} tabIndex={-1} ref={sheetRef}>
              <span className="msm-sheet__grab" aria-hidden />
              <div className="msm-sheet__head">
                <h2>
                  {title} {titleAddon}
                </h2>
                <Tag size="small" status={mvp ? 'neutral' : 'error'} className="msm-attention__count">
                  {t('msm.open', { n: openN })}
                </Tag>
                {edit}
                <IconButton className="msm-attention__collapse" aria-label={t('msm.collapse')} onClick={() => setSheet(false)}>
                  <CapeIcon name="close" size={20} />
                </IconButton>
              </div>
              {note && <p className="msm-attention__note">{note}</p>}
              {legend}
              <ul className="msm-sfeed">{list}</ul>
            </section>
          </>
        )}
        {drawer}
      </>
    );

  return (
    <div className={`msm-side${collapsed ? ' msm-side--collapsed' : ''}${side === 'start' ? ' msm-side--start' : ''}`} ref={ref}>
      {collapsed ? (
        <button type="button" className="msm-attention-rail" aria-label={t('msm.expand')} title={t('msm.expand')} onClick={() => set(false)}>
          <CapeIcon name="chevronLeft" size={20} className={side === 'start' ? 'v2-rot' : 'msm-flip'} />
          <span className="msm-attention-rail__n">{openN}</span>
          <span className="msm-attention-rail__label">{title}</span>
        </button>
      ) : (
        <aside className="msm-attention" aria-label={title}>
          <div className="msm-attention__head">
            <h2>
              {title} {titleAddon}
            </h2>
            <Tag size="small" status={mvp ? 'neutral' : 'error'} className="msm-attention__count">
              {t('msm.open', { n: openN })}
            </Tag>
            {note && (
              <IconButton className="msm-attention__info msm-edit" aria-label={String(note)} data-tip={String(note)}>
                <CapeIcon name="info" size={20} />
              </IconButton>
            )}
            {edit}
            <IconButton className="msm-attention__collapse msm-edit" aria-label={t('msm.collapse')} data-tip={t('msm.collapse')} onClick={() => set(true)}>
              <CapeIcon name="chevronLeft" size={20} className={side === 'start' ? 'msm-flip' : 'v2-rot'} />
            </IconButton>
          </div>
          {legend}
          <ul className="msm-afeed">{list}</ul>
        </aside>
      )}
      {drawer}
    </div>
  );
}
