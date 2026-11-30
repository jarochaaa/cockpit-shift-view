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
