import { useTranslation } from 'react-i18next';
import { Button } from '../../cape/Button';
import { Tag } from '../../cape/Tag';
import type { FeedAlert } from '../../domain/alerts';
import type { ContextItem } from '../../domain/context';
import { formatRange, isMockKind } from '../../domain/context';
import { Drawer } from '../prod/Drawers';
import { useMvp } from '../tier';
import { AiIcon } from './AiIcon';
import type { AlertRow } from './AttentionPanel';

const TAG: Record<FeedAlert['state'], 'error' | 'warning' | 'success' | 'info'> = { critical: 'error', trending: 'warning', recovered: 'success', context: 'info' };
type Sug = 'shift' | 'logistics' | 'store' | 'jira' | 'stores' | 'none';

/** Suggested actions, limited to: call someone, raise a Jira ticket, contact other stores, or no action. Nothing here resolves the alert. */
function suggestions(a: FeedAlert): Sug[] {
  if (a.state === 'recovered') return ['none'];
  if (a.state === 'context') return a.ctxKind === 'weather' ? ['logistics'] : a.ctxKind === 'event' ? ['shift'] : ['shift', 'stores'];
  if (a.kpi === 'pfrSystem') return ['jira'];
  if (a.kpi === 'pfr') return ['store'];
  if (a.kpi === 'awt') return ['logistics'];
  return a.storeId ? ['shift', 'stores'] : ['shift', 'logistics'];
}

/**
 * Right-hand details of one alert row: context, AI agent analysis and suggestions. Informative only, no button resolves anything.
 * Store alerts open the store page; country-level ones apply the country scope (no scrolling).
 */
export function AlertDrawer({ alert: a, row, item, unit, countryName, onClose, onOpenStore, onShowStores }: { alert: FeedAlert; row: AlertRow; item?: ContextItem; unit: (k: FeedAlert['kpi'], v: number) => string; countryName: string; onClose: () => void; onOpenStore?: () => void; onShowStores: () => void }) {
  const { t, i18n } = useTranslation();
  const mvp = useMvp();
  const kpi = t(`msm.k.${a.kpi === 'pfrSystem' ? 'pfr' : a.kpi}`);
  const v = unit(a.kpi, a.value);
  const thr = unit(a.kpi, a.threshold);
  const lines: string[] = [];
  if (a.state === 'context') {
    if (item) {
      lines.push(item.message);
      lines.push(t('msm.am.range', { range: formatRange(item.from, item.to, i18n.language) }));
      if (item.note) lines.push(t('msm.am.note', { note: item.note }));
    }
  } else if (a.state === 'recovered') lines.push(t('msm.am.c.recovered', { kpi, v, thr, h: a.hours }));
  else if (a.kpi === 'pfrSystem') lines.push(t('msm.am.c.pfrSystem', { kpi, n: a.stores, d: a.of }));
  else if (a.state === 'trending') lines.push(t('msm.am.c.trending', { kpi, v, thr, m: a.etaMin }));
  else if (a.kpi === 'late') lines.push(a.counts ? t('msm.am.c.late', { kpi, v, thr, n: a.counts.n, d: a.counts.d }) : t('msm.am.c.lateBare', { kpi, v, thr }));
  else if (a.kpi === 'pfr') lines.push(t('msm.am.c.pfr', { kpi, v, u: unit('pfr', a.usual ?? a.threshold), n: a.counts?.n, d: a.counts?.d }));
  else {
    lines.push(t('msm.am.c.over', { kpi, v, thr }));
    if (a.unassigned) lines.push(t('msm.am.c.unassigned', { n: a.unassigned }));
  }
  if (a.also?.length) lines.push(t('msm.af.f.also', { list: a.also.map((k) => t(`msm.k.${k}`)).join(', ') }));
  // Deviation text is End Vision; the row already holds it formatted. AI analysis and suggestions are End Vision layers too.
  if (!mvp && row.delta) lines.push(t('msm.am.c.dod', { v: row.delta.text.replace(` ${t('msm.af.vs')}`, '') }));

  const aiKey = a.state === 'context' ? 'context' : a.state === 'recovered' ? 'recovered' : a.kpi === 'pfrSystem' ? 'pfrSystem' : a.state === 'trending' ? 'trending' : a.kpi === 'pfr' ? 'pfr' : a.kpi === 'awt' ? 'awt' : 'peak';
  const basis = a.state === 'context' ? 'basisContext' : a.storeId ? 'basisStore' : 'basisCountry';
  const sugs = suggestions(a);
  const storeFooter = !!a.storeId && !!onOpenStore;

  return (
    <Drawer
      title={row.title}
      onClose={onClose}
      closeLabel={t('msm.am.close')}
      footer={
        <>
          <Button variant="tertiary" status="inverse" onClick={onClose}>
            {t('msm.am.close')}
          </Button>
          {storeFooter ? (
            <Button variant="secondary" status="inverse" onClick={onOpenStore}>
              {t('msm.am.openStore')}
            </Button>
          ) : (
            <Button variant="secondary" status="inverse" onClick={onShowStores}>
              {t('msm.am.showStores')}
            </Button>
          )}
        </>
      }
    >
      <div className="msm-modal__body msm-dr msm-am">
        <div className="msm-modal__meta">
          <Tag size="small" status={mvp ? 'neutral' : TAG[a.state]}>
            {row.tag}
          </Tag>
          {item && isMockKind(item.kind) && !mvp && (
            <Tag size="small" status="neutral">
              {t('msm.ctx.mock')}
            </Tag>
          )}
          <span className="msm-arow__time">{row.time}</span>
          {!a.storeId && <span className="msm-arow__time">· {countryName}</span>}
        </div>
        <section aria-labelledby="am-ctx">
          <h3 id="am-ctx">{t('msm.am.context')}</h3>
          {lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </section>
        {!mvp && (
        <section className="msm-suggest msm-suggest--ai" aria-labelledby="am-ai">
          <h3 id="am-ai">
            <AiIcon size={18} className="msm-ai-icon" />
            {t('msm.am.ai')}
            <Tag size="small" status="branded">
              {t('msm.am.aiTag')}
            </Tag>
          </h3>
          <p>{t(`msm.am.a.${aiKey}`, { kpi, m: a.etaMin })}</p>
          <div className="msm-suggest__contact">
            <span>{t('msm.am.confidence', { level: t('msm.am.level'), basis: t(`msm.am.${basis}`) })}</span>
          </div>
        </section>
        )}
        {!mvp && (
        <section aria-labelledby="am-sug">
          <h3 id="am-sug">{t('msm.am.suggestions')}</h3>
          <ul className="msm-modal__acts">
            {sugs.map((s) => {
              const x = t(`msm.am.s.${s}`, { returnObjects: true }) as string[];
              return (
                <li key={s}>
                  <span>
                    <b>{x[0]}</b>
                    <small>{x[1]}</small>
                    {x[2] && <small>{x[2]}</small>}
                  </span>
                </li>
              );
            })}
          </ul>
          {sugs[0] === 'none' && a.storeId && (
            <p className="msm-am__contact">
              <b>{t('msm.am.contact')}</b>
              <span>{t('msm.am.phone')}</span>
            </p>
          )}
        </section>
        )}
      </div>
    </Drawer>
  );
}
