import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import './networkCharts.css';
import { NOW_FRACTION, NOW_HOUR } from '../../domain/network';
import type { NetworkDay, Series } from '../../domain/network';

/** Both charts show the working day only, 6 h to 23 h. */
const FIRST = 6;
const COUNT = 24 - FIRST;
const W = 1000;
const H = 200;
const SLOT = W / COUNT;
const cx = (h: number) => (h - FIRST + 0.5) * SLOT;

/** Top of the axis rounded up to a readable step, with three even ticks from 0. */
function axis(max: number) {
  const step = max > 4000 ? 3000 : max > 2000 ? 1500 : max > 900 ? 600 : max > 300 ? 150 : max > 120 ? 60 : max > 45 ? 30 : 15;
  const top = Math.ceil(max / step) * step;
  return { top, ticks: [0, 1, 2, 3].map((i) => Math.round((top / 3) * i)) };
}
const fmt = (v: number) => v.toLocaleString('en-US');
/** Bars are plain boxes so their top corners use the Cape radius token (fully rounded caps). */
const BAR_W = 0.62 / COUNT;
function Bar({ h, from, value, top, cls, title }: { h: number; from: number; value: number; top: number; cls: string; title: string }) {
  return (
    <span
      className={`net__bar net__bar--${cls}`}
      title={title}
      style={{ left: `${((h - FIRST + 0.5) / COUNT - BAR_W / 2) * 100}%`, width: `${BAR_W * 100}%`, bottom: `${(from / top) * 100}%`, height: `${(value / top) * 100}%` }}
    />
  );
}
const inDay = <T,>(vals: T[]) => vals.slice(FIRST);
const hoursShown = Array.from({ length: COUNT }, (_, i) => i + FIRST);

const path = (vals: number[], top: number, stepped = false) =>
  inDay(vals)
    .map((v, i) => {
      const y = (H - (v / top) * H).toFixed(1);
      return stepped ? `${i === 0 ? 'M' : 'L'}${(i * SLOT).toFixed(1)},${y} L${((i + 1) * SLOT).toFixed(1)},${y}` : `${i === 0 ? 'M' : 'L'}${cx(i + FIRST).toFixed(1)},${y}`;
    })
    .join(' ');

/** Where the plot starts and how it is divided: Vision charts use the working day; the MVP graph passes its own slots, "Now" position and x labels. */
interface Geo {
  now: number | null;
  labels: { at: number; text: string }[];
}

function Frame({ top, ticks, children, bars, unit, legend, geo }: { top: number; ticks: number[]; children: React.ReactNode; bars?: React.ReactNode; unit: string; legend: { cls: string; text: string }[]; geo?: Geo }) {
  const { t } = useTranslation();
  const now = geo ? geo.now : (NOW_HOUR + NOW_FRACTION - FIRST) / COUNT;
  const labels = geo ? geo.labels : hoursShown.filter((h) => h % 3 === 0).map((h) => ({ at: (h - FIRST + 0.5) / COUNT, text: `${h} h` }));
  return (
    <div className="net" dir="ltr" role="img" aria-label={unit}>
      <span className="net__unit">{unit}</span>
      <div className="net__body">
        <div className="net__y" aria-hidden>
          {ticks.map((v) => (
            <span key={v} style={{ bottom: `${(v / top) * 100}%` }}>
              {fmt(v)}
            </span>
          ))}
        </div>
        <div className="net__plot">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
            {ticks.map((v) => (
              <line key={v} className="net__grid" x1="0" x2={W} y1={H - (v / top) * H} y2={H - (v / top) * H} />
            ))}
            {children}
            {now != null && <line className="net__nowline" x1={(now * W).toFixed(1)} x2={(now * W).toFixed(1)} y1="0" y2={H} />}
          </svg>
          {bars}
          {now != null && (
            <span className="net__tag" style={{ left: `${now * 100}%` }}>
              {t('msm.net.now')}
            </span>
          )}
        </div>
      </div>
      <div className="net__x" aria-hidden>
        {labels.map((l) => (
          <span key={l.text + l.at} style={{ left: `${l.at * 100}%` }}>
            {l.text}
          </span>
        ))}
      </div>
      <ul className="net__legend">
        {legend.map((l) => (
          <li key={l.cls}>
            <i className={`net__sw net__sw--${l.cls}`} />
            {l.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Orders or units per hour for the whole network: what happened, what is still expected, and the forecast. */
export function OrdersUnitsChart({ day, mode }: { day: NetworkDay; mode: 'orders' | 'units' }) {
  const { t } = useTranslation();
  const s: Series = mode === 'orders' ? day.orders : day.units;
  const max = Math.max(...inDay(s.forecast), ...inDay(s.actual).map((v, i) => (v ?? 0) + (inDay(s.projection)[i] ?? 0)));
  const { top, ticks } = axis(max * 1.05);
  const label = mode === 'orders' ? t('msm.net.ordersActual') : t('msm.net.unitsActual');
  return (
    <Frame
      top={top}
      ticks={ticks}
      bars={hoursShown.map((h) => {
        const a = s.actual[h] ?? 0;
        const p = s.projection[h] ?? 0;
        return (
          <span key={h}>
            {p > 0 && <Bar h={h} from={a} value={p} top={top} cls="proj" title={`${h} h · ${t('msm.net.projection')}: ${fmt(p)}`} />}
            {a > 0 && <Bar h={h} from={0} value={a} top={top} cls={p > 0 ? 'actual net__bar--flat' : 'actual'} title={`${h} h · ${label}: ${fmt(a)}`} />}
          </span>
        );
      })}
      unit={mode === 'orders' ? t('msm.net.ordersUnit') : t('msm.net.unitsUnit')}
      legend={[
        { cls: 'actual', text: label },
        { cls: 'proj', text: t('msm.net.projection') },
        { cls: 'forecast', text: t('msm.net.forecast') },
      ]}
    >
      <path className="net__forecast" d={path(s.forecast, top)} />
    </Frame>
  );
}

/** Pickers per hour for the whole network: active against scheduled and required. */
export function PickersChart({ day }: { day: NetworkDay }) {
  const { t } = useTranslation();
  const p = day.pickers;
  const max = Math.max(...inDay(p.planned), ...inDay(p.required));
  const { top, ticks } = axis(max * 1.05);
  return (
    <Frame
      top={top}
      ticks={ticks}
      bars={hoursShown.map((h) => {
        const a = p.active[h];
        return a == null ? null : <Bar key={h} h={h} from={0} value={a} top={top} cls="actual" title={`${h} h · ${t('msm.net.pickersActive')}: ${a}`} />;
      })}
      unit={t('msm.net.pickersUnit')}
      legend={[
        { cls: 'actual', text: t('msm.net.pickersActive') },
        { cls: 'planned', text: t('msm.net.pickersPlanned') },
        { cls: 'required', text: t('msm.net.pickersRequired') },
      ]}
    >
      <path className="net__planned" d={path(p.planned, top, true)} />
      <path className="net__required" d={path(p.required, top, true)} />
    </Frame>
  );
}

/** Top of the axis at a round step (1, 2, 2.5, 5 x 10^n), for series whose values are small or fractional (minutes, ratios, rates). */
function niceAxis(max: number) {
  const raw = Math.max(max, 0.0001) / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag;
  const dec = step < 1 ? 2 : step % 1 ? 1 : 0;
  const ticks = [0, 1, 2, 3].map((i) => +(step * i).toFixed(dec));
  return { top: step * 3, ticks };
}

export type MvpFormat = 'columns' | 'stacked' | 'track';
export interface MvpStage {
  name: string;
  cls: string;
  values: (number | null)[];
}

/**
 * MVP graph: the chosen metric as bars with the previous period as a dashed line on top (the same pairing as the network charts),
 * in the same chart frame, axis and "Now" marker. Three bar styles: columns, stacked columns (prep time stages) and columns on a light track.
 * Every slot is a hover and keyboard target: the hovered bar is highlighted, the others dim, and a tooltip shows the slot, the value and the previous period.
 */
export function MvpSeriesChart({
  labels,
  values,
  prev,
  prevLabel,
  now,
  format,
  unit,
  label,
  fmtValue,
  stages,
}: {
  labels: string[];
  values: (number | null)[];
  prev: (number | null)[];
  prevLabel: string;
  now: number | null;
  format: MvpFormat;
  unit: string;
  label: string;
  fmtValue: (v: number) => string;
  stages?: MvpStage[];
}) {
  const [hot, setHot] = useState<number | null>(null);
  const count = values.length;
  const slot = W / count;
  const cxi = (i: number) => (i + 0.5) * slot;
  const max = Math.max(...values.map((v) => v ?? 0), ...prev.map((v) => v ?? 0), 0.01);
  const { top, ticks } = max >= 100 ? axis(max * 1.05) : niceAxis(max * 1.1);
  const barW = (count > 10 ? 0.62 : 0.5) / count;
  const pts = values.map((v, i) => ({ i, v })).filter((p): p is { i: number; v: number } => p.v != null);
  const prevPts = prev.map((v, i) => ({ i, v })).filter((p): p is { i: number; v: number } => p.v != null);
  const line = prevPts.map((p, k) => `${k === 0 ? 'M' : 'L'}${cxi(p.i).toFixed(1)},${(H - (p.v / top) * H).toFixed(1)}`).join(' ');
  const dim = (i: number) => (hot != null && hot !== i ? ' is-dim' : hot === i ? ' is-hot' : '');
  const stackFrom = (i: number, k: number) => (stages ? stages.slice(0, k).reduce((n, s) => n + (s.values[i] ?? 0), 0) : 0);
  const bar = (i: number, from: number, v: number, cls: string, key: string) => (
    <span
      key={key}
      className={`net__bar net__bar--${cls}`}
      style={{ left: `${((i + 0.5) / count - barW / 2) * 100}%`, width: `${barW * 100}%`, bottom: `${(from / top) * 100}%`, height: `${(v / top) * 100}%` }}
    />
  );
  const tipLines = (i: number, v: number) => [
    labels[i],
    `${label}: ${fmtValue(v)}`,
    ...(stages ? stages.map((s) => `${s.name}: ${fmtValue(s.values[i] ?? 0)}`) : []),
    ...(prev[i] != null ? [`${prevLabel}: ${fmtValue(prev[i] as number)}`] : []),
  ];
  const hotPt = pts.find((p) => p.i === hot);
  const tipLeft = hotPt ? ((hotPt.i + 0.5) / count) * 100 : 0;
  const tipTop = hotPt ? Math.max(hotPt.v, prev[hotPt.i] ?? 0) : 0;
  const step = count > 18 ? 4 : count > 12 ? 3 : count > 8 ? 2 : 1;
  const xLabels = labels.map((text, i) => ({ at: (i + 0.5) / count, text, i })).filter((l) => l.i % step === 0);
  return (
    <Frame
      top={top}
      ticks={ticks}
      unit={unit}
      geo={{ now, labels: xLabels }}
      bars={
        <>
          {format === 'track' && values.map((_, i) => bar(i, 0, top, 'track net__bar--flat', `t${i}`))}
          {pts.map((p) =>
            format === 'stacked' && stages
              ? stages.map((s, k) => bar(p.i, stackFrom(p.i, k), s.values[p.i] ?? 0, `${s.cls} net__bar--flat${dim(p.i)}`, `${p.i}${s.cls}`))
              : bar(p.i, 0, p.v, `actual net__bar--flat${dim(p.i)}`, `b${p.i}`),
          )}
          {hotPt && <span className="net__guide" style={{ left: `${tipLeft}%` }} />}
          {pts.map((p) => (
            <span
              key={`hit${p.i}`}
              className="net__hit"
              tabIndex={0}
              role="img"
              aria-label={tipLines(p.i, p.v).join(', ')}
              style={{ left: `${(p.i / count) * 100}%`, width: `${100 / count}%` }}
              onMouseEnter={() => setHot(p.i)}
              onMouseLeave={() => setHot(null)}
              onFocus={() => setHot(p.i)}
              onBlur={() => setHot(null)}
            />
          ))}
          {hotPt && (
            <span className={`net__tip${tipLeft > 70 ? ' net__tip--end' : tipLeft < 15 ? ' net__tip--start' : ''}`} style={{ left: `${tipLeft}%`, bottom: `calc(${Math.min(100, (tipTop / top) * 100)}% + 8px)` }}>
              {tipLines(hotPt.i, hotPt.v).map((l, k) => (
                <span key={k}>{l}</span>
              ))}
            </span>
          )}
        </>
      }
      legend={[...(stages ? stages.map((s) => ({ cls: s.cls, text: s.name })) : [{ cls: 'actual', text: label }]), { cls: 'forecast', text: prevLabel }]}
    >
      {line && <path className="net__forecast" d={line} />}
    </Frame>
  );
}
