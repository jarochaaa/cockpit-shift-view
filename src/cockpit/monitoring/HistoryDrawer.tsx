import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '../../cape/Select';
import { CapeIcon } from '../legacy/icons';
import { Drawer } from '../prod/Drawers';
import { METRIC, countryValue } from '../../domain/metrics';
import { HOURS, TREND_KEYS, heatStep, heatmap, storeBase, trend, worstWindows } from '../../domain/history';
import type { StruggleMetric, Trend, TrendKey } from '../../domain/history';
import type { StoreRow } from '../../domain/monitoring';

const W = 300;
const H = 88;
const PAD = 6;
const STEPS = 5;

type Fmt = (k: TrendKey | StruggleMetric, v: number) => string;

/** One small multiple: daily line, previous period (dashed), weekly average markers and monthly average segments. */
function Spark({ tr, label, unitFmt, kpi, days, periodWord, vs }: { tr: Trend; label: string; unitFmt: (v: number) => string; kpi: TrendKey; days: number; periodWord: string; vs: string }) {
  const { t } = useTranslation();
  const all = [...tr.cur, ...tr.prev];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const x = (i: number) => PAD + (i / (days - 1)) * (W - 2 * PAD);
  const y = (v: number) => H - PAD - ((v - lo) / Math.max(1e-9, hi - lo)) * (H - 2 * PAD);
  const line = (a: number[]) => a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const tone = Math.abs(tr.delta) < 0.3 ? 'flat' : (tr.delta > 0) === (kpi === 'nsfr') ? 'better' : 'worse';
  const delta = `${tr.delta > 0 ? '+' : tr.delta < 0 ? '−' : ''}${Math.abs(tr.delta).toFixed(1)}%`;
  const avgLabel = t('msm.hist.avgOf', { period: periodWord });
  return (
    <figure className="msm-hspark">
      <figcaption>
        <b>{label}</b>
        <span className="msm-hspark__avg">
          {unitFmt(tr.avg)} <small>{avgLabel}</small>
        </span>
        <span className={`msm-hcmp msm-hcmp--${tone}`}>
          {tone !== 'flat' && <CapeIcon name={tr.delta > 0 ? 'arrowUp' : 'arrowDown'} size={14} />}
          <b>{delta}</b>
          <small>{vs}</small>
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('msm.hist.chartAria', { kpi: label, v: unitFmt(tr.avg), period: periodWord, d: delta, vs })}>
        <path d={line(tr.prev)} className="msm-hline msm-hline--prev" />
        {tr.monthly.map((m, i) => (
          <line key={i} x1={x(i * 30)} x2={x(i * 30 + 29)} y1={y(m)} y2={y(m)} className="msm-hline msm-hline--month" />
        ))}
        <path d={line(tr.cur)} className="msm-hline msm-hline--cur" />
        {tr.weekly.map((w, i) => (
          <circle key={i} cx={x(i * 7 + 3)} cy={y(w)} r={3.5} className="msm-hdot" />
        ))}
      </svg>
    </figure>
  );
}

/**
 * End Vision: History drawer (mock). Trend per KPI for the last 30 or 60 days, and the Struggle windows heatmap
 * (hour of the day x weekday) for one store or all stores in scope, with the three worst windows listed for shift planning.
 */
export function HistoryDrawer({ onClose, scoped, C, info }: { onClose: () => void; scoped: StoreRow[]; C: { late: number; assign: number; prep: number }; info: (k: string) => ReactNode }) {
  const { t } = useTranslation();
  const [days, setDays] = useState<30 | 60>(30);
  const [store, setStore] = useState('all');
  const [metric, setMetric] = useState<StruggleMetric>('assign');
  const minF = (v: number) => t('msm.min', { v: v.toFixed(1) });
  const base: Record<TrendKey, number> = { picking: countryValue(METRIC.picking, scoped), assign: C.assign, prep: C.prep, late: C.late, nsfr: countryValue(METRIC.nsfr, scoped) };
  const fmt: Fmt = (k, v) => (k === 'late' ? `${v.toFixed(v < 10 ? 1 : 0)}%` : k === 'nsfr' ? `${v.toFixed(1)}%` : minF(v));
  const kpiName = (k: string) => t(`msm.k.${k}`, { defaultValue: METRIC[k]?.label ?? k });
  const periodWord = t(`msm.hist.period.${days === 60 || days === 30 ? 'month' : 'week'}`);
  const wd = t('msm.hist.wd', { returnObjects: true }) as string[];

  const sel = scoped.find((s) => s.id === store);
  const hbase = sel ? storeBase(sel, metric) : metric === 'late' ? C.late : C.assign;
  const heat = heatmap(sel ? sel.id : 'all', metric, hbase);
  const worst = worstWindows(heat);
  const mFmt = (v: number) => fmt(metric, v);

  return (
    <Drawer title={t('msm.hist.title')} onClose={onClose} wide closeLabel={t('msm.hist.close')}>
      <p className="msm-hist__intro">
        {t('msm.hist.intro')} {info('history')}
      </p>

      <section className="msm-hist__sec" aria-labelledby="hist-trend">
        <div className="msm-hist__head">
          <h3 id="hist-trend">{t('msm.hist.trendTitle')}</h3>
          <span className="msm-seg" role="tablist" aria-label={t('msm.hist.rangeLabel')}>
            {([30, 60] as const).map((d) => (
              <button key={d} type="button" role="tab" aria-selected={days === d} className={days === d ? 'is-on' : undefined} onClick={() => setDays(d)}>
                {t(`msm.hist.r.${d}d`)}
              </button>
            ))}
          </span>
        </div>
        <ul className="msm-hist__legend" aria-hidden>
          <li><i className="msm-hkey msm-hkey--cur" />{t('msm.hist.legend.cur')}</li>
          <li><i className="msm-hkey msm-hkey--prev" />{t('msm.hist.legend.prev')}</li>
          <li><i className="msm-hkey msm-hkey--dot" />{t('msm.hist.legend.weekly')}</li>
          <li><i className="msm-hkey msm-hkey--month" />{t('msm.hist.legend.monthly')}</li>
        </ul>
        <div className="msm-hist__grid">
          {TREND_KEYS.map((k) => (
            <Spark key={`${k}${days}`} tr={trend(k, base[k], days)} kpi={k} label={kpiName(k)} unitFmt={(v) => fmt(k, v)} days={days} periodWord={periodWord} vs={t('msm.hist.vs', { n: days })} />
          ))}
        </div>
      </section>

      <section className="msm-hist__sec" aria-labelledby="hist-struggle">
        <div className="msm-hist__head">
          <h3 id="hist-struggle">
            {t('msm.hist.struggleTitle')} {info('struggle')}
          </h3>
          <Select
            className="msm-scope__select"
            wrapperClassName="msm-scope__sel msm-hist__store"
            aria-label={t('msm.hist.store')}
            value={store}
            onChange={setStore}
            options={[{ value: 'all', label: `${t('msm.hist.store')}: ${t('msm.hist.allStores')}` }, ...scoped.map((s) => ({ value: s.id, label: `${t('msm.hist.store')}: ${s.name}` }))]}
          />
          <span className="msm-seg" role="tablist" aria-label={t('msm.hist.metric')}>
            {(['assign', 'late'] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={metric === m} className={metric === m ? 'is-on' : undefined} onClick={() => setMetric(m)}>
                {kpiName(m)}
              </button>
            ))}
          </span>
        </div>
        <p className="msm-hist__note">{t('msm.hist.struggleNote')}</p>
        <div className="msm-heat-wrap">
          <table className="msm-heat">
            <thead>
              <tr>
                <td />
                {HOURS.map((h) => (
                  <th key={h} scope="col">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {heat.grid.map((row, di) => (
                <tr key={di}>
                  <th scope="row">{wd[di]}</th>
                  {row.map((v, hi) => (
                    <td key={hi} className={`msm-heat__c msm-heat__c--${heatStep(heat, v, STEPS)}`} title={t('msm.hist.cellAria', { day: wd[di], h: HOURS[hi], kpi: kpiName(metric), v: mFmt(v) })}>
                      <span className="msm-sr">{t('msm.hist.cellAria', { day: wd[di], h: HOURS[hi], kpi: kpiName(metric), v: mFmt(v) })}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="msm-heat__legend" role="img" aria-label={`${t('msm.hist.legendAria')}: ${mFmt(heat.min)} – ${mFmt(heat.max)}`}>
          <span>{t('msm.hist.low')} · {mFmt(heat.min)}</span>
          {Array.from({ length: STEPS }, (_, i) => (
            <i key={i} className={`msm-heat__c--${i}`} />
          ))}
          <span>{mFmt(heat.max)} · {t('msm.hist.high')}</span>
        </div>
        <h4 className="msm-hist__worst">{t('msm.hist.worstTitle')}</h4>
        <ol className="msm-hist__list">
          {worst.map((w) => (
            <li key={`${w.day}${w.from}`}>{t('msm.hist.win', { day: wd[w.day], from: w.from, to: w.to, kpi: kpiName(metric), v: mFmt(w.v) })}</li>
          ))}
        </ol>
      </section>
    </Drawer>
  );
}
