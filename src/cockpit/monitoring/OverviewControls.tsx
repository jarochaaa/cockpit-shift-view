import type { ReactNode, Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../cape/Button';
import { IconButton } from '../../cape/IconButton';
import { Tag } from '../../cape/Tag';
import { CapeIcon } from '../legacy/icons';
import type { IconName } from '../legacy/icons';
import { Popover } from './Popover';
import { WINDOWS, baseDays } from '../../domain/live';
import type { Base, Range, Win } from '../../domain/live';
import { HIST_RANGES } from '../../domain/history';
import type { HistRange } from '../../domain/history';

/** The one card header of the Overview: title (+ "i") and quiet meta on the left, actions on the right, always one row. */
export function CardHead({ title, meta, metaTip, mid, children, headRef }: { title: ReactNode; meta?: ReactNode; metaTip?: string; mid?: ReactNode; children?: ReactNode; headRef?: Ref<HTMLDivElement> }) {
  return (
    <div className="msm-hd" ref={headRef}>
      <h2 className="msm-hd__title">{title}</h2>
      {meta != null && (
        <span className="msm-hd__meta" title={metaTip} aria-live="polite">
          {meta}
        </span>
      )}
      {mid}
      {children && <div className="msm-hd__actions">{children}</div>}
    </div>
  );
}

function Option({ on, children, onClick, icon }: { on: boolean; children: ReactNode; onClick: () => void; icon?: ReactNode }) {
  return (
    <button type="button" className={`msm-pop__opt${on ? ' is-on' : ''}`} aria-pressed={on} onClick={onClick}>
      {icon}
      <span>{children}</span>
      {on && <CapeIcon name="checkCircle" size={16} className="msm-pop__tick" />}
    </button>
  );
}

const fmtDate = (v: string) => {
  const d = new Date(`${v}T00:00:00`);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

/** Date of the comparisons: a compact pill in the page header, with the options and the helper line in a popover. */
export function DateControl({ base, setBase }: { base: Base; setBase: (b: Base) => void }) {
  const { t } = useTranslation();
  const value = base.range === 'custom' && base.from && base.to ? `${fmtDate(base.from)} – ${fmtDate(base.to)}` : t(`msm.date.${base.range}`);
  return (
    <Popover
      label={t('msm.date.label')}
      width={300}
      trigger={(p) => (
        <Button ref={p.ref} variant="secondary" status="inverse" size="medium" className={`v2-pill msm-datepill${p.open ? ' is-on' : ''}`} aria-haspopup={p['aria-haspopup']} aria-expanded={p['aria-expanded']} aria-label={t('msm.date.button', { v: value })} title={t('msm.date.note2')} startIcon={<CapeIcon name="date" size={20} />} onClick={p.toggle}>
          {value}
        </Button>
      )}
    >
      {(close) => (
        <>
          <div className="msm-pop__opts">
            {(['today', 'yesterday', '7d', 'custom'] as Range[]).map((r) => (
              <Option key={r} on={base.range === r} onClick={() => (setBase({ ...base, range: r }), r !== 'custom' && close())}>
                {t(`msm.date.${r}`)}
              </Option>
            ))}
          </div>
          {base.range === 'custom' && (
            <div className="msm-pop__dates">
              <label>
                <span>{t('msm.date.from')}</span>
                <input type="date" className="msm-date" value={base.from} max={base.to || undefined} onChange={(e) => setBase({ ...base, from: e.target.value })} />
              </label>
              <label>
                <span>{t('msm.date.to')}</span>
                <input type="date" className="msm-date" value={base.to} min={base.from || undefined} onChange={(e) => setBase({ ...base, to: e.target.value })} />
              </label>
              {base.from && base.to && <small>{t('msm.date.rangeDays', { n: baseDays(base) })}</small>}
            </div>
          )}
          <p className="msm-pop__note">{t('msm.date.note2')}</p>
        </>
      )}
    </Popover>
  );
}

/** Country performance: one filter icon opens the time window and the history range (one choice in total); a Tag shows the current basis. */
export function PerfFilter({ win, hist, onWin, onHist }: { win: Win; hist: HistRange | null; onWin: (w: Win) => void; onHist: (h: HistRange) => void }) {
  const { t } = useTranslation();
  const basis = hist ? t('msm.perf.basisHist', { n: hist.replace(/\D/g, '') }) : t(`msm.perf.basisWin.${win}`);
  return (
    <>
      <Tag size="small" status="neutral" className="msm-hd__tag">
        {basis}
      </Tag>
      <Popover
        label={t('msm.perf.filter')}
        width={260}
        trigger={(p) => (
          <IconButton ref={p.ref} className="msm-edit" data-tip={t('msm.perf.filter')} aria-label={`${t('msm.perf.filter')}: ${basis}`} aria-haspopup={p['aria-haspopup']} aria-expanded={p['aria-expanded']} onClick={p.toggle}>
            <CapeIcon name="filter" size={20} />
          </IconButton>
        )}
      >
        {(close) => (
          <>
            <section className="msm-pop__sec">
              <h3 className="msm-pop__h">{t('msm.perf.window')}</h3>
              <div className="msm-pop__opts">
                {WINDOWS.map((w) => (
                  <Option key={w} on={!hist && win === w} onClick={() => (onWin(w), close())}>
                    {t(`msm.perf.basisWin.${w}`)}
                  </Option>
                ))}
              </div>
            </section>
            <section className="msm-pop__sec">
              <h3 className="msm-pop__h">{t('msm.perf.history')}</h3>
              <div className="msm-pop__opts">
                {HIST_RANGES.map((r) => (
                  <Option key={r} on={hist === r} onClick={() => (onHist(r), close())}>
                    {t(`msm.hist.r.${r}`)}
                  </Option>
                ))}
              </div>
            </section>
          </>
        )}
      </Popover>
    </>
  );
}

export interface StatusOpt {
  key: string;
  label: string;
  count: number;
  icon: IconName;
  tone: string;
}

export interface StoresFilterProps {
  statuses: string[];
  statusOpts: StatusOpt[] | null;
  onStatus: (k: string) => void;
  clusters: string[];
  clusterOpts: { value: string; label: string; count: number }[];
  onClusters: (v: string[]) => void;
  critical: boolean;
  onCritical: (v: boolean) => void;
  active: number;
  onClear: () => void;
}

/** Stores by priority: every filter in one popover, behind one icon button with a count badge. */
export function StoresFilter(f: StoresFilterProps) {
  const { t } = useTranslation();
  const toggle = (v: string) => f.onClusters(f.clusters.includes(v) ? f.clusters.filter((x) => x !== v) : [...f.clusters, v]);
  return (
    <Popover
      label={t('msm.filters.title')}
      width={340}
      trigger={(p) => (
        <IconButton ref={p.ref} className={`msm-edit msm-filterbtn${f.active ? ' is-on' : ''}`} data-tip={t('msm.filters.title')} aria-label={f.active ? `${t('msm.filters.title')}: ${t('msm.filters.count', { n: f.active })}` : t('msm.filters.title')} aria-haspopup={p['aria-haspopup']} aria-expanded={p['aria-expanded']} onClick={p.toggle}>
          <CapeIcon name="filter" size={20} />
          {f.active > 0 && <span className="msm-filterbtn__n" aria-hidden="true">{f.active}</span>}
        </IconButton>
      )}
    >
      {() => (
        <>
          {f.statusOpts && (
            <section className="msm-pop__sec">
              <h3 className="msm-pop__h">{t('msm.filters.status')}</h3>
              <div className="msm-pop__chips" role="group" aria-label={t('msm.filters.status')}>
                {f.statusOpts.map((c, i) => {
                  const on = i === 0 ? f.statuses.length === 0 : f.statuses.includes(c.key);
                  return (
                    <button key={c.key} type="button" className={`msm-pop__chip msm-pop__chip--${c.tone}${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => f.onStatus(c.key)}>
                      <CapeIcon name={c.icon} size={16} />
                      <span>{c.label}</span>
                      <b>{c.count}</b>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
          <section className="msm-pop__sec">
            <h3 className="msm-pop__h">{t('msm.cluster.label')}</h3>
            <p className="msm-pop__help">{t('msm.cluster.help')}</p>
            <div className="msm-pop__list" role="group" aria-label={t('msm.cluster.label')}>
              {f.clusterOpts.map((o) => (
                <label key={o.value} className="msm-pop__row">
                  <input type="checkbox" className="msm-multi__box" checked={f.clusters.includes(o.value)} onChange={() => toggle(o.value)} />
                  <span>{o.label}</span>
                </label>
              ))}
            </div>
          </section>
          <section className="msm-pop__sec msm-pop__sec--row">
            <label className="msm-pop__switch" htmlFor="msm-crit">
              <span>{t('msm.filters.critical')}</span>
              <input id="msm-crit" type="checkbox" role="switch" className="msm-switch" checked={f.critical} onChange={(e) => f.onCritical(e.target.checked)} />
            </label>
          </section>
          <div className="msm-pop__foot">
            <Button size="small" variant="secondary" disabled={f.active === 0} onClick={f.onClear}>
              {t('msm.filters.clear2')}
            </Button>
          </div>
        </>
      )}
    </Popover>
  );
}

/** Sort: any shown metric, direction worst to best / best to worst, reset. Applies to the list and the cards. */
export function StoresSort({ keys, label, sortKey, dir, onKey, onDir, isDefault, onReset }: { keys: string[]; label: (k: string) => string; sortKey: string; dir: 'worst' | 'best'; onKey: (k: string) => void; onDir: (d: 'worst' | 'best') => void; isDefault: boolean; onReset: () => void }) {
  const { t } = useTranslation();
  const name = sortKey === 'name';
  return (
    <Popover
      label={t('msm.sort.by')}
      width={300}
      trigger={(p) => (
        <IconButton ref={p.ref} className={`msm-edit${isDefault ? '' : ' is-on'}`} data-tip={t('msm.sort.menu')} aria-label={`${t('msm.sort.menu')}: ${label(sortKey)}`} aria-haspopup={p['aria-haspopup']} aria-expanded={p['aria-expanded']} onClick={p.toggle}>
          <CapeIcon name="sort" size={20} />
        </IconButton>
      )}
    >
      {() => (
        <>
          <section className="msm-pop__sec">
            <h3 className="msm-pop__h">{t('msm.sort.by')}</h3>
            <div className="msm-pop__opts msm-pop__opts--scroll">
              {keys.map((k) => (
                <Option key={k} on={sortKey === k} onClick={() => onKey(k)}>
                  {label(k)}
                </Option>
              ))}
            </div>
          </section>
          <section className="msm-pop__sec">
            <h3 className="msm-pop__h">{t('msm.sort.direction')}</h3>
            <div className="msm-pop__opts">
              <Option on={dir === 'worst'} icon={<CapeIcon name="arrowDown" size={16} />} onClick={() => onDir('worst')}>
                {name ? t('msm.sort.az') : t('msm.sort.worstBest')}
              </Option>
              <Option on={dir === 'best'} icon={<CapeIcon name="arrowUp" size={16} />} onClick={() => onDir('best')}>
                {name ? t('msm.sort.za') : t('msm.sort.bestWorst')}
              </Option>
            </div>
          </section>
          <div className="msm-pop__foot">
            <Button size="small" variant="secondary" disabled={isDefault} onClick={onReset}>
              {t('msm.sort.reset')}
            </Button>
          </div>
        </>
      )}
    </Popover>
  );
}
