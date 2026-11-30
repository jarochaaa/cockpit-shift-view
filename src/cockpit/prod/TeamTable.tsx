import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FAIL_ALERT, IDLE_TINT_SHARE, SHIFT_MIN, duration } from '../../domain/prod';
import type { TeamRow } from '../../domain/prod';
import type { State, TeamSortKey } from '../../state';
import { CapeIcon } from '../legacy/icons';

const COLS: { key: TeamSortKey; label: string }[] = [
  { key: 'name', label: 'Picker' },
  { key: 'assignment', label: 'Assignment Time' },
  { key: 'picking', label: 'Picking Time' },
  { key: 'pickingPerItem', label: 'Picking Time / Item' },
  { key: 'packing', label: 'Packing Time' },
  { key: 'prep', label: 'Prep Time' },
  { key: 'pfr', label: 'Partial fulfillment' },
  { key: 'failRate', label: 'Fail rate' },
  { key: 'successful', label: 'Successful' },
  { key: 'receivingPerSku', label: 'Receiving Time / SKU' },
];

const value = (r: TeamRow, k: TeamSortKey): number | string => {
  switch (k) {
    case 'name':
      return r.name;
    case 'prep':
      return r.assignment + r.picking + r.packing;
    case 'receivingPerSku':
      return r.receivingPerSku ?? -1;
    case 'nsfr':
      return r.nsfr;
    case 'ordersPerHour':
      return r.successful / (SHIFT_MIN / 60);
    case 'realIdle':
      return r.idleMin - r.breakMin;
    case 'breaks':
      return r.breakMin;
    case 'default':
      return 0;
    default:
      return r[k];
  }
};
const pct = (n: number) => `${(n * 100).toFixed(2)}%`;

/**
 * Opt-in extension used by the Cape store page only (the Legacy view never passes it): nSFR, Orders per picker and the idle time of the
 * whole shift split into real idle and scheduled breaks. `info` renders the definition popover; `tint` (End Vision) softly marks a real idle share above the mock threshold.
 */
export interface TeamExtra {
  info: (k: string) => ReactNode;
  tint: boolean;
}

/** Picker team, the 10 columns production shows; every header sorts, a fail rate above 5% turns red and flags the row. */
export function TeamTable({ rows, sort, onSort, extra }: { rows: TeamRow[]; sort: State['sort']; onSort: (k: TeamSortKey) => void; extra?: TeamExtra }) {
  const { t } = useTranslation();
  const more: { key: TeamSortKey; label: string; info: string }[] = extra
    ? [
        { key: 'nsfr', label: t('msm.team.nsfr'), info: 'pickerNsfr' },
        { key: 'ordersPerHour', label: t('msm.team.orders'), info: 'pickerOrders' },
        { key: 'realIdle', label: t('msm.team.real'), info: 'pickerIdle' },
        { key: 'breaks', label: t('msm.team.breaks'), info: '' },
      ]
    : [];
  const head = (c: { key: TeamSortKey; label: string }, info?: string) => {
    const on = sort.key === c.key;
    return (
      <th key={c.key} aria-sort={on ? (sort.dir === 'desc' ? 'descending' : 'ascending') : 'none'}>
        <button type="button" className={`pd-sort${on ? ' pd-sort--on' : ''}`} onClick={() => onSort(c.key)}>
          <span>{c.label}</span>
          <CapeIcon name="sort" size={14} />
        </button>
        {info && extra?.info(info)}
      </th>
    );
  };
  const sorted =
    sort.key === 'default'
      ? rows
      : [...rows].sort((a, b) => {
          const x = value(a, sort.key);
          const y = value(b, sort.key);
          const c = typeof x === 'string' ? x.localeCompare(String(y)) : x - (y as number);
          return sort.dir === 'desc' ? -c : c;
        });
  return (
    <div className="pd-table-scroll">
      <table className="pd-team">
        <thead>
          {extra && (
            <tr className="pd-team__group">
              <th colSpan={COLS.length + 2} aria-hidden />
              <th colSpan={2} scope="colgroup">{t('msm.team.idleGroup')}</th>
            </tr>
          )}
          <tr>
            {COLS.map((c) => head(c))}
            {more.map((c) => head(c, c.info))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => {
            const alert = r.failRate > FAIL_ALERT;
            const real = r.idleMin - r.breakMin;
            const share = real / SHIFT_MIN;
            const hot = !!extra?.tint && share > IDLE_TINT_SHARE;
            return (
              <tr key={r.id} className={alert ? 'pd-team__alert' : undefined}>
                <td>{r.name}</td>
                <td data-label="Assignment Time">{duration(r.assignment)}</td>
                <td data-label="Picking Time">{duration(r.picking)}</td>
                <td data-label="Picking Time / Item">{duration(r.pickingPerItem)}</td>
                <td data-label="Packing Time">{duration(r.packing)}</td>
                <td data-label="Prep Time">{duration(r.assignment + r.picking + r.packing)}</td>
                <td data-label="Partial fulfillment" className="pd-ok">{pct(r.pfr)}</td>
                <td data-label="Fail rate" className={alert ? 'pd-bad' : 'pd-ok'}>{pct(r.failRate)}</td>
                <td data-label="Successful">{r.successful}</td>
                <td data-label="Receiving Time / SKU">
                  {r.receivingPerSku == null ? (
                    '—'
                  ) : (
                    <>
                      <b>{duration(r.receivingPerSku)}</b> <span className="pd-muted">{r.receivingUnits} units</span>
                    </>
                  )}
                </td>
                {extra && (
                  <>
                    <td data-label={t('msm.team.nsfr')}>{(r.nsfr * 100).toFixed(1)}%</td>
                    <td data-label={t('msm.team.orders')}>{t('msm.team.perHour', { v: (r.successful / (SHIFT_MIN / 60)).toFixed(1) })}</td>
                    <td data-label={t('msm.team.real')} className={`pd-team__idle${hot ? ' pd-team__idle--tint' : ''}`} title={hot ? t('msm.team.tint', { v: IDLE_TINT_SHARE * 100 }) : undefined}>
                      <b>{t('msm.team.min', { v: real })}</b> <span className="pd-muted">{t('msm.team.share', { v: Math.round(share * 100) })}</span>
                    </td>
                    <td data-label={t('msm.team.breaks')}>{t('msm.team.min', { v: r.breakMin })}</td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
