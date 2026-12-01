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

function Frame({ top, ticks, children, bars, unit, legend }: { top: number; ticks: number[]; children: React.ReactNode; bars?: React.ReactNode; unit: string; legend: { cls: string; text: string }[] }) {
  const { t } = useTranslation();
  const nowX = ((NOW_HOUR + NOW_FRACTION - FIRST) / COUNT) * 100;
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
            <line className="net__nowline" x1={((NOW_HOUR + NOW_FRACTION - FIRST) * SLOT).toFixed(1)} x2={((NOW_HOUR + NOW_FRACTION - FIRST) * SLOT).toFixed(1)} y1="0" y2={H} />
          </svg>
          {bars}
          <span className="net__tag" style={{ left: `${nowX}%` }}>
            {t('msm.net.now')}
          </span>
        </div>
      </div>
      <div className="net__x" aria-hidden>
        {hoursShown
          .filter((h) => h % 3 === 0)
          .map((h) => (
            <span key={h} style={{ left: `${((h - FIRST + 0.5) / COUNT) * 100}%` }}>
              {h} h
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

export type MvpFormat = 'columns' | 'stacked' | 'area' | 'step' | 'markers' | 'track';
export interface MvpStage {
  name: string;
  cls: string;
  values: (number | null)[];
}

/** Smooth path through the points (Catmull-Rom turned into Beziers). */
function smooth(p: { x: number; y: number }[]) {
  if (p.length < 2) return '';
  let d = `M${p[0].x.toFixed(1)},${p[0].y.toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i];
    const b = p[i];
    const c = p[i + 1];
    const e = p[i + 2] ?? c;
    d += ` C${(b.x + (c.x - a.x) / 6).toFixed(1)},${(b.y + (c.y - a.y) / 6).toFixed(1)} ${(c.x - (e.x - b.x) / 6).toFixed(1)},${(c.y - (e.y - b.y) / 6).toFixed(1)} ${c.x.toFixed(1)},${c.y.toFixed(1)}`;
  }
  return d;
}

/**
 * MVP graph: one metric per hour for today, in the same chart frame, axis and "Now" marker as the network charts.
 * Six formats: columns, stacked columns, smooth area, stepped area, line with markers and a baseline, columns on a light track.
 * Every hour is a hover and keyboard target: the hovered hour is highlighted, the others dim, and a tooltip shows hour and value.
 */
export function MvpSeriesChart({ values, format, unit, label, fmtValue, stages }: { values: (number | null)[]; format: MvpFormat; unit: string; label: string; fmtValue: (v: number) => string; stages?: MvpStage[] }) {
  const [hot, setHot] = useState<number | null>(null);
  const shown = inDay(values);
  const max = Math.max(...shown.map((v) => v ?? 0), 0.01);
  const { top, ticks } = format === 'columns' && max >= 100 ? axis(max * 1.05) : niceAxis(max * 1.1);
  const pts = hoursShown.map((h) => ({ h, v: values[h] })).filter((p): p is { h: number; v: number } => p.v != null);
  const xy = pts.map((p) => ({ x: cx(p.h), y: H - (p.v / top) * H }));
  const mean = pts.reduce((n, p) => n + p.v, 0) / Math.max(1, pts.length);
  const dim = (h: number) => (hot != null && hot !== h ? ' is-dim' : hot === h ? ' is-hot' : '');
  const stepD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${((p.h - FIRST) * SLOT).toFixed(1)},${xy[i].y.toFixed(1)} L${((p.h - FIRST + 1) * SLOT).toFixed(1)},${xy[i].y.toFixed(1)}`).join(' ');
  const base = xy.length ? `L${xy[xy.length - 1].x.toFixed(1)},${H} L${xy[0].x.toFixed(1)},${H} Z` : '';
  const line = format === 'area' ? smooth(xy) : format === 'step' ? stepD : xy.map((q, i) => `${i === 0 ? 'M' : 'L'}${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ');
  const areaD = format === 'area' ? `${line} ${base}` : format === 'step' && pts.length ? `${stepD} L${((pts[pts.length - 1].h - FIRST + 1) * SLOT).toFixed(1)},${H} L${((pts[0].h - FIRST) * SLOT).toFixed(1)},${H} Z` : '';
  const isBars = format === 'columns' || format === 'stacked' || format === 'track';
  const hotPt = pts.find((p) => p.h === hot);
  const tipLines = (h: number, v: number) => (stages ? [`${h} h · ${label}: ${fmtValue(v)}`, ...stages.map((s) => `${s.name}: ${fmtValue(s.values[h] ?? 0)}`)] : [`${h} h`, `${label}: ${fmtValue(v)}`]);
  const tipH = hotPt ? tipLines(hotPt.h, hotPt.v) : [];
  const tipLeft = hotPt ? ((hotPt.h - FIRST + 0.5) / COUNT) * 100 : 0;
  const stackFrom = (h: number, i: number) => (stages ? stages.slice(0, i).reduce((n, s) => n + (s.values[h] ?? 0), 0) : 0);
  return (
    <Frame
      top={top}
      ticks={ticks}
      unit={unit}
      bars={
        <>
          {format === 'track' && hoursShown.map((h) => <Bar key={`t${h}`} h={h} from={0} value={top} top={top} cls="track net__bar--flat" title="" />)}
          {isBars &&
            pts.map((p) =>
              format === 'stacked' && stages ? (
                stages.map((s, i) => <Bar key={`${p.h}${s.cls}`} h={p.h} from={stackFrom(p.h, i)} value={s.values[p.h] ?? 0} top={top} cls={`${s.cls} net__bar--flat${dim(p.h)}`} title="" />)
              ) : (
                <Bar key={p.h} h={p.h} from={0} value={p.v} top={top} cls={`${format === 'track' ? 'actual' : 'actual'} net__bar--flat${dim(p.h)}`} title="" />
              ),
            )}
          {!isBars && hotPt && <span className="net__guide" style={{ left: `${tipLeft}%` }} />}
          {format === 'markers' && pts.map((p) => <span key={p.h} className={`net__dot${dim(p.h)}`} style={{ left: `${((p.h - FIRST + 0.5) / COUNT) * 100}%`, bottom: `${(p.v / top) * 100}%` }} />)}
          {format === 'area' && hotPt && <span className="net__dot is-hot" style={{ left: `${tipLeft}%`, bottom: `${(hotPt.v / top) * 100}%` }} />}
          {format === 'step' && hotPt && <span className="net__dot net__dot--warn is-hot" style={{ left: `${tipLeft}%`, bottom: `${(hotPt.v / top) * 100}%` }} />}
          {pts.map((p) => (
            <span
              key={`hit${p.h}`}
              className="net__hit"
              tabIndex={0}
              role="img"
              aria-label={tipLines(p.h, p.v).join(', ')}
              style={{ left: `${((p.h - FIRST) / COUNT) * 100}%`, width: `${100 / COUNT}%` }}
              onMouseEnter={() => setHot(p.h)}
              onMouseLeave={() => setHot(null)}
              onFocus={() => setHot(p.h)}
              onBlur={() => setHot(null)}
            />
          ))}
          {hotPt && (
            <span className={`net__tip${tipLeft > 70 ? ' net__tip--end' : ''}`} style={{ left: `${tipLeft}%`, bottom: `calc(${Math.min(100, ((stages ? stackFrom(hotPt.h, stages.length) : hotPt.v) / top) * 100)}% + 8px)` }}>
              {tipH.map((l, i) => (
                <span key={i}>{l}</span>
              ))}
            </span>
          )}
        </>
      }
      legend={stages ? stages.map((s) => ({ cls: s.cls, text: s.name })) : [{ cls: format === 'step' ? 'warn' : 'actual', text: label }]}
    >
      {areaD && <path className={`net__area${format === 'step' ? ' net__area--warn' : ''}`} d={areaD} />}
      {(format === 'area' || format === 'step' || format === 'markers') && <path className={`net__line${format === 'step' ? ' net__line--warn' : ''}`} d={line} />}
      {format === 'markers' && pts.length > 0 && <line className="net__base" x1="0" x2={W} y1={H - (mean / top) * H} y2={H - (mean / top) * H} />}
    </Frame>
  );
}
