import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '../../cape/Select';
import { MVP_GRAPH_KEYS, MVP_WINDOWS, mvpGraph } from '../../domain/mvp';
import type { MvpGraphKey, MvpSlot, MvpWin } from '../../domain/mvp';
import type { NetworkDay } from '../../domain/network';
import type { StoreRow } from '../../domain/monitoring';
import { CardHead } from './OverviewControls';
import { MvpSeriesChart } from './NetworkCharts';
import type { MvpFormat, MvpStage } from './NetworkCharts';
import './mvpStrings';

const n0 = (v: number) => Math.round(v).toLocaleString('en-US');

/** Time filter of a card: today, yesterday, rolling hours and the week. Each card keeps its own choice. */
export function MvpTime({ value, onChange }: { value: MvpWin; onChange: (w: MvpWin) => void }) {
  const { t } = useTranslation();
  return (
    <Select
      className="v2-range msm-timesel"
      wrapperClassName="v2-range-wrap msm-timesel__wrap"
      aria-label={t('msm.mvp.time')}
      value={value}
      onChange={(v) => onChange(v as MvpWin)}
      options={MVP_WINDOWS.map((w) => ({ value: w, label: t(`msm.mvp.timeOpt.${w}`) }))}
    />
  );
}

/**
 * Metric graph: one metric (dropdown) over its own time filter, as bars with the previous period as a dashed line on top.
 * Used by the MVP Overview and the End Vision Overview.
 */
export function MetricGraphCard({ scoped, day, info, win, onWin }: { scoped: StoreRow[]; day: NetworkDay; info: (k: string) => ReactNode; win?: MvpWin; onWin?: (w: MvpWin) => void }) {
  const { t, i18n } = useTranslation();
  const [graph, setGraph] = useState<MvpGraphKey>('successful');
  const [ownWin, setOwnWin] = useState<MvpWin>('today');
  const graphWin = win ?? ownWin;
  const setGraphWin = onWin ?? setOwnWin;
  const min = (v: number) => t('msm.min', { v: v.toFixed(1) });
  const g = mvpGraph(graph, scoped, day, graphWin);
  const FORMAT: Record<MvpGraphKey, MvpFormat> = { successful: 'columns', prep: 'stacked', dispatch: 'columns', putaway: 'columns', utr: 'columns', pfr: 'track' };
  const slotLabel = (sl: MvpSlot) => {
    if (sl.kind === 'h') return `${sl.n} h`;
    if (sl.kind === 'm') return `${String(Math.floor(sl.n / 60)).padStart(2, '0')}:${String(sl.n % 60).padStart(2, '0')}`;
    const d = new Date();
    d.setDate(d.getDate() - sl.n);
    return d.toLocaleDateString(i18n.language, { weekday: 'short' });
  };
  const kind = g.slots[0].kind;
  const stages: MvpStage[] | undefined = g.stages
    ? [
        { name: t('msm.mvp.assignment'), cls: 'stage-a', values: g.stages.assign },
        { name: t('msm.mvp.picking'), cls: 'stage-b', values: g.stages.pick },
        { name: t('msm.mvp.packing'), cls: 'stage-c', values: g.stages.pack },
      ]
    : undefined;
  const unitOf: Record<MvpGraphKey, (v: number) => string> = {
    successful: n0,
    prep: min,
    dispatch: min,
    putaway: min,
    utr: (v) => v.toFixed(2),
    pfr: (v) => `${v.toFixed(2)}%`,
  };
  return (
    <section className="msm-card msm-card--hd msm-chartcard">
      <CardHead title={<>{t(`msm.mvp.graph.${graph}`)} {info('mvpGraph')}</>} meta={t('msm.mvp.graphMeta', { win: t(`msm.mvp.timeOpt.${graphWin}`), by: t(`msm.mvp.by.${kind}`) })} metaTip={t('msm.mvp.graphNote')}>
        <Select
          className="v2-range msm-mvp-metric"
          wrapperClassName="v2-range-wrap msm-mvp-metric__wrap"
          aria-label={t('msm.mvp.graphMetric')}
          value={graph}
          onChange={(v) => setGraph(v as MvpGraphKey)}
          options={MVP_GRAPH_KEYS.map((k) => ({ value: k, label: t(`msm.mvp.graph.${k}`) }))}
        />
        <MvpTime value={graphWin} onChange={setGraphWin} />
      </CardHead>
      <MvpSeriesChart
        labels={g.slots.map(slotLabel)}
        values={g.values}
        prev={g.prev}
        prevLabel={graphWin === 'week' ? t('msm.mvp.prevWeek') : t('msm.mvp.prevDay')}
        now={g.now}
        format={FORMAT[graph]}
        stages={stages}
        unit={t(`msm.mvp.graphUnit.${graph}`, { per: t(`msm.mvp.per.${kind}`) })}
        label={t(`msm.mvp.graph.${graph}`)}
        fmtValue={unitOf[graph]}
      />
    </section>
  );
}
