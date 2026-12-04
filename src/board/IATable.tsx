import { useEffect, useMemo, useRef, useState } from 'react';
import { IA_ROWS, MVP_CUT, MVP_IA } from './iaData';

const SHEET = 'https://docs.google.com/spreadsheets/d/1jVD-QPSqIl6TcFvejJJWrsh151462OBJYLJ-Dq_Aoy0/edit';
const CATS = ['All', ...Array.from(new Set(IA_ROWS.map((r) => r.cat)))];

/** Floating, expanded Information Architecture table: every data point, who needs it, where it lives and how feasible it is. */
export function IATable({ onClose, mvp = false }: { onClose: () => void; mvp?: boolean }) {
  const [tab, setTab] = useState<'mvp' | 'ia'>(mvp ? 'mvp' : 'ia');
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return IA_ROWS.filter((r) => (cat === 'All' || r.cat === cat) && (!n || `${r.metric} ${r.desc} ${r.persona} ${r.source}`.toLowerCase().includes(n)));
  }, [cat, q]);
  const mvpView = mvp && tab === 'mvp';
  return (
    <div className="ps-ia-layer">
      <div className="ps-ia-backdrop" onClick={onClose} aria-hidden />
      <div className="ps-ia-panel" role="dialog" aria-modal="true" aria-label="Information Architecture" tabIndex={-1} ref={ref}>
        <header className="ps-ia-head">
          <div>
            <h2>{mvpView ? 'Information Architecture · MVP' : 'Information Architecture · Multi-Store Data'}</h2>
            {mvpView ? (
              <p>
                {MVP_IA.length} data points in PM order · source: PM sheet, tab Definitions comparison (rows above the UTR line).
              </p>
            ) : (
            <p>
              {rows.length} of {IA_ROWS.length} data points · feasibility is a design estimate to validate with Data and Engineering; Unknown when we cannot tell yet.{' '}
              <a href={SHEET} target="_blank" rel="noreferrer">
                Open spreadsheet
              </a>
            </p>
            )}
          </div>
          <button type="button" className="ps-ia-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>
        {mvp && (
          <div className="ps-ia-chips ps-ia-tabs" role="tablist" aria-label="Information Architecture view">
            {([['mvp', 'MVP'], ['ia', 'End-Vision']] as const).map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>
                {l}
              </button>
            ))}
          </div>
        )}
        {mvpView ? (
          <div className="ps-ia-scroll">
            <table className="ps-ia-table">
              <thead>
                <tr>
                  {['Group', 'Data point', 'Type', 'Level', 'Comparison periods', 'Filters', 'Definition', 'Notes'].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MVP_IA.map((r) => (
                  <tr key={`${r.group}${r.metric}`}>
                    <td>{r.group}</td>
                    <th scope="row">{r.metric}</th>
                    <td>{r.type}</td>
                    <td>{r.level}</td>
                    <td>{r.compare}</td>
                    <td>{r.filters}</td>
                    <td>{r.def}</td>
                    <td>{r.note ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3 className="ps-ia-sub">Not in MVP</h3>
            <table className="ps-ia-table">
              <thead>
                <tr>
                  {['Item', 'Reason', 'Why'].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MVP_CUT.map((r) => (
                  <tr key={r.item}>
                    <th scope="row">{r.item}</th>
                    <td>{r.reason}</td>
                    <td>{r.why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
        <>
        <div className="ps-ia-tools">
          <input type="search" placeholder="Search data point, cluster or source" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
          <div className="ps-ia-chips" role="group" aria-label="Category">
            {CATS.map((c) => (
              <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}>
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="ps-ia-scroll">
          <table className="ps-ia-table">
            <thead>
              <tr>
                {['Category', 'Data point / metric', 'Description', 'Target cluster', 'Current source / tool', 'Feasibility', 'Critical when', 'Expected action when critical', 'LATAM class', 'Evidence', 'Top 10 (rank · why)'].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.metric}>
                  <td>{r.cat}</td>
                  <th scope="row">{r.metric}</th>
                  <td>{r.desc}</td>
                  <td>{r.persona}</td>
                  <td>{r.source}</td>
                  <td>
                    <span className={`ps-ia-feas${r.feas == null ? ' ps-ia-feas--unknown' : r.feas >= 80 ? ' ps-ia-feas--high' : ' ps-ia-feas--mid'}`}>{r.feas == null ? 'Unknown' : `${r.feas}%`}</span>
                  </td>
                  <td>{r.critical}</td>
                  <td>{r.action}</td>
                  <td>{r.klass}</td>
                  <td>{r.evidence}</td>
                  <td>{r.top10 || '—'}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={11} className="ps-ia-empty">
                    No data points match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
