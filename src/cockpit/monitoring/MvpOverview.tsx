import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Indicator } from '../../cape/Indicator';
import { Select } from '../../cape/Select';
import { CapeIcon } from '../legacy/icons';
import { MVP_GRAPH_KEYS, mvpCompare, mvpLive, mvpMetrics, mvpSeries, mvpStageSeries } from '../../domain/mvp';
import type { MvpGraphKey, MvpWin } from '../../domain/mvp';
import type { NetworkDay } from '../../domain/network';
import type { StoreRow } from '../../domain/monitoring';
import { CardHead } from './OverviewControls';
import { MvpSeriesChart } from './NetworkCharts';
import type { MvpFormat, MvpStage } from './NetworkCharts';
import './mvpStrings';
import './mvp.css';

const n0 = (v: number) => Math.round(v).toLocaleString('en-US');
const signed = (d: number) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d).toFixed(1)}%`;

interface TileProps {
  id: string;
  label: string;
  info: ReactNode;
  value: string;
  /** Secondary lines under the value: counts and ratios, always with their denominator. */
  notes?: string[];
  /** Breakdown shown on hover and keyboard focus of the value. */
  hover?: { title: string; rows: [string, string][]; foot?: string };
  win: MvpWin;
}

/** The MVP Overview: four live tiles, one graph with a metric dropdown, nine key metrics. Comparisons are only today vs yesterday and this week vs last week. */
export function MvpOverview({ scoped, day, win, info, mobile, children }: { scoped: StoreRow[]; day: NetworkDay; win: MvpWin; info: (k: string) => ReactNode; mobile: boolean; children?: ReactNode }) {
  const { t } = useTranslation();
  const [graph, setGraph] = useState<MvpGraphKey>('successful');
  const live = mvpLive(scoped);
  const M = mvpMetrics(scoped, day, win);
  const min = (v: number) => t('msm.min', { v: v.toFixed(1) });
  const pct = (v: number, d = 1) => `${v.toFixed(d)}%`;
  const of = (n: number) => t('msm.mvp.of', { n: n0(n), d: n0(M.orders) });
  const winLabel = t(`msm.mvp.timeOpt.${win}`);

  const deltas = (key: string, w: MvpWin) => {
    const c = mvpCompare(key, w);
    const row = (d: number, label: string, tip: string) => (
      <span className="msm-mvp-d" tabIndex={0} data-tip={tip} aria-label={`${tip}: ${signed(d)}`}>
        <b>
          {d !== 0 && <CapeIcon name={d > 0 ? 'arrowUp' : 'arrowDown'} size={12} />}
          {signed(d)}
        </b>
        <small>{label}</small>
      </span>
    );
    return (
      <span className="msm-mvp-cmp" role="group" aria-label={`${t('msm.succ.full.dod')}, ${t('msm.succ.full.wow')}`}>
        {row(c.dod, t('msm.cmp.dod'), t('msm.succ.full.dod'))}
        {row(c.wow, t('msm.cmp.wow'), t('msm.succ.full.wow'))}
      </span>
    );
  };

  const tile = ({ id, label, info: i, value, notes, hover, win: w }: TileProps) => (
    <div className="v2-stat msm-tile msm-mvp-tile" key={id} data-mvp={id}>
      <div className="msm-tile__row">
        <div className={`msm-tile__text${hover ? ' msm-mvp-hov' : ''}`} tabIndex={hover ? 0 : undefined} aria-label={hover ? `${label}: ${value}. ${hover.title}: ${hover.rows.map((r) => `${r[0]} ${r[1]}`).join(', ')}` : undefined}>
          <span className="v2-stat__value">{value}</span>
          <span className="v2-stat__label msm-tile__label">
            {label} {i}
          </span>
          {notes?.map((x) => (
            <span className="msm-tile__foot msm-tile__count" key={x}>
              {x}
            </span>
          ))}
          {hover && (
            <span className="msm-mvp-pop" role="tooltip">
              <b>{hover.title}</b>
              {hover.rows.map(([a, b]) => (
                <span key={a}>
                  <span>{a}</span>
                  <i>{b}</i>
                </span>
              ))}
              {hover.foot && <small>{hover.foot}</small>}
            </span>
          )}
        </div>
      </div>
      {deltas(id, w)}
    </div>
  );

  // Hourly graph: the chosen metric for today, same chart frame as the network charts.
  const values = mvpSeries(graph, scoped, day);
  const FORMAT: Record<MvpGraphKey, MvpFormat> = { successful: 'columns', prep: 'stacked', dispatch: 'area', putaway: 'step', utr: 'markers', pfr: 'track' };
  const st = graph === 'prep' ? mvpStageSeries(scoped, day) : null;
  const stages: MvpStage[] | undefined = st
    ? [
        { name: t('msm.mvp.assignment'), cls: 'stage-a', values: st.assign },
        { name: t('msm.mvp.picking'), cls: 'stage-b', values: st.pick },
        { name: t('msm.mvp.packing'), cls: 'stage-c', values: st.pack },
      ]
    : undefined;
  const unitOf: Record<MvpGraphKey, (v: number) => string> = {
    successful: n0,
    prep: min,
    dispatch: min,
    putaway: min,
    utr: (v) => v.toFixed(2),
    pfr: (v) => pct(v, 2),
  };

  const liveTile = (id: string, label: string, infoKey: string, value: string, notes: string[]) => tile({ id, label, info: info(infoKey), value, notes, win: 'today' });

  return (
    <div className="msm-main">
      <section className="msm-card msm-card--hd msm-strip">
        <CardHead title={<>{t('msm.liveNow')} <span className="msm-liveDot"><Indicator status="success" size="small" /></span> {info('mvpLive')}</>} meta={t('msm.mvp.liveMeta')} metaTip={t('msm.liveNote', { every: t('msm.liveEvery') })} />
        <div className="v2-stats msm-mvp-live">
          {liveTile('late', t('msm.mvp.late'), 'mvpLate', n0(live.late), [t('msm.mvp.lateNote', { p: ((live.late / Math.max(1, live.inProgress)) * 100).toFixed(1) })])}
          {liveTile('unassigned', t('msm.mvp.unassigned'), 'mvpUnassigned', n0(live.unassigned), [t('msm.mvp.unassignedNote')])}
          {liveTile('inprogress', t('msm.mvp.inprogress'), 'mvpInprogress', n0(live.inProgress), [t('msm.mvp.onHold', { n: n0(live.onHold) })])}
          {liveTile('pickers', t('msm.mvp.pickers'), 'mvpPickers', `${n0(live.idle)} / ${n0(live.active)}`, [t('msm.mvp.pickersNote', { n: n0(live.idle + live.active) })])}
        </div>
      </section>

      <div className="msm-mvp-pair">
      <section className="msm-card msm-card--hd msm-card--mvp">
        <CardHead title={<>{t('msm.mvp.keyTitle')}</>} meta={mobile ? undefined : t('msm.mvp.keyMeta', { n: n0(M.orders), win: winLabel })} metaTip={t('msm.weightedW', { n: n0(M.orders), win: winLabel })} />
        <div className="msm-grid">
          {tile({ id: 'successful', label: t('msm.mvp.successful'), info: info('mvpSuccessful'), value: n0(M.successful), notes: [t('msm.mvp.units', { n: n0(M.units) }), t('msm.mvp.perPicker', { v: M.perPicker.toFixed(1) })], win })}
          {tile({
            id: 'prep',
            label: t('msm.mvp.prep'),
            info: info('mvpPrep'),
            value: min(M.prep),
            win,
            hover: { title: t('msm.mvp.prepHover'), rows: [[t('msm.mvp.assignment'), min(M.assign)], [t('msm.mvp.picking'), min(M.pick)], [t('msm.mvp.packing'), min(M.pack)]] },
          })}
          {tile({ id: 'assign', label: t('msm.mvp.assign'), info: info('mvpAssign'), value: min(M.assign), win })}
          {tile({ id: 'basket', label: t('msm.mvp.basket'), info: info('mvpBasket'), value: M.basket.toFixed(1), notes: [t('msm.mvp.basketNote')], win })}
          {tile({ id: 'seamless', label: t('msm.mvp.seamless'), info: info('mvpSeamless'), value: pct((M.seamlessCount / Math.max(1, M.orders)) * 100), notes: [t('msm.mvp.seamlessNote', { n: n0(M.seamlessCount), d: n0(M.orders) })], win })}
          {tile({ id: 'pfr', label: t('msm.mvp.pfr'), info: info('mvpPfr'), value: pct((M.pfrCount / Math.max(1, M.orders)) * 100), notes: [of(M.pfrCount)], win })}
          {tile({
            id: 'issues',
            label: t('msm.mvp.issues'),
            info: info('mvpIssues'),
            value: n0(M.issues),
            notes: [t('msm.mvp.issuesNote', { p: M.issueRate.toFixed(1) })],
            win,
            hover: { title: t('msm.mvp.topSku'), rows: [[M.sku, t('msm.mvp.topSkuLine', { n: M.skuRefunds })]], foot: t('msm.mvp.topSkuMock') },
          })}
          {tile({ id: 'fail', label: t('msm.mvp.fail'), info: info('mvpFail'), value: pct((M.failCount / Math.max(1, M.orders)) * 100), notes: [of(M.failCount)], win })}
          {tile({ id: 'utr', label: t('msm.mvp.utr'), info: info('mvpUtr'), value: M.utr.toFixed(1), notes: [t('msm.mvp.utrNote')], win })}
        </div>
      </section>
      <section className="msm-card msm-card--hd msm-chartcard">
        <CardHead title={<>{t(`msm.mvp.graph.${graph}`)} {info('mvpGraph')}</>} meta={t('msm.mvp.graphMeta')} metaTip={t('msm.mvp.graphNote')}>
          <Select
            className="v2-range msm-mvp-metric"
            wrapperClassName="v2-range-wrap msm-mvp-metric__wrap"
            aria-label={t('msm.mvp.graphMetric')}
            value={graph}
            onChange={(v) => setGraph(v as MvpGraphKey)}
            options={MVP_GRAPH_KEYS.map((k) => ({ value: k, label: t(`msm.mvp.graph.${k}`) }))}
          />
        </CardHead>
        <MvpSeriesChart values={values} format={FORMAT[graph]} stages={stages} unit={t(`msm.mvp.graphUnit.${graph}`)} label={t(`msm.mvp.graph.${graph}`)} fmtValue={unitOf[graph]} />
      </section>

      </div>
      {children}
    </div>
  );
}
