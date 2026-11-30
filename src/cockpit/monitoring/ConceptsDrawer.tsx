import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../cape/Button';
import { Tag } from '../../cape/Tag';
import { CapeIcon } from '../legacy/icons';
import { CONCEPT_ALERTS } from '../../domain/alerts';
import './strings';
import './monitoring.css';

function Card({ title, children, lead }: { title: string; lead?: string; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section className="msm-cx-card" aria-label={title}>
      <header>
        <h3>{title}</h3>
        <Tag size="small" status="neutral">{t('msm.af.concept')}</Tag>
      </header>
      {lead && <p className="msm-cx-lead">{lead}</p>}
      {children}
    </section>
  );
}

/**
 * Prototype panel box: one single place for the End-Vision concepts, outside the main flow. Static Cape-styled mockups
 * (lists, tags, disabled buttons) with no data, logic or navigation. Opens as a wide right-hand drawer.
 */
export function ConceptsDrawer({ onClose, dark, dir }: { onClose: () => void; dark: boolean; dir: 'ltr' | 'rtl' }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);
  const sample = t('msm.cx.admin.sample', { returnObjects: true }) as string[];
  const counts = [6, 7, 5];
  return (
    <div className="msm-cx-layer" data-theme={dark ? 'cape-dark-b2b' : 'cape-light-b2b'} dir={dir}>
      <div className="msm-cx-backdrop" onClick={onClose} aria-hidden />
      <div className="msm-cx-panel" role="dialog" aria-modal="true" aria-label={t('msm.cx.title')} tabIndex={-1} ref={ref}>
        <header className="msm-cx-head">
          <h2>{t('msm.cx.title')}</h2>
          <button type="button" className="pd-icon-btn" aria-label={t('msm.cx.close')} onClick={onClose}>
            <CapeIcon name="close" size={20} />
          </button>
        </header>
        <div className="msm-cx-body">
          <p className="msm-cx-lead">{t('msm.cx.intro')}</p>

          <Card title={t('msm.cx.admin.title')} lead={t('msm.cx.admin.lead')}>
            <div className="msm-cx-cols">
              <div className="msm-cx-block">
                <h4>{t('msm.cx.admin.clusters')}</h4>
                <p>{t('msm.cx.admin.clustersText')}</p>
                <ul className="msm-cx-list">
                  {sample.map((n, i) => (
                    <li key={n}>
                      <span>{n}</span>
                      <Tag size="small" status="neutral">{t('msm.cx.admin.stores', { n: counts[i] })}</Tag>
                    </li>
                  ))}
                </ul>
                <Button variant="secondary" size="small" disabled>{t('msm.cx.admin.add')}</Button>
              </div>
              <div className="msm-cx-block">
                <h4>{t('msm.cx.admin.open')}</h4>
                <p>{t('msm.cx.admin.openText')}</p>
                <ul className="msm-cx-list">
                  {[1, 2].map((n) => (
                    <li key={n}>
                      <span>{t('msm.cx.admin.storeN', { n })}</span>
                      <Tag size="small" status="neutral">{t('msm.cx.admin.statusOpen')}</Tag>
                      <Button variant="tertiary" size="small" disabled>{t('msm.cx.admin.closeBtn')}</Button>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="msm-cx-block">
                <h4>{t('msm.cx.admin.hours')}</h4>
                <p>{t('msm.cx.admin.hoursText')}</p>
                <ul className="msm-cx-list">
                  <li>
                    <span>{t('msm.cx.admin.hoursField')}</span>
                    <Tag size="small" status="neutral">{t('msm.cx.admin.hoursSample')}</Tag>
                  </li>
                </ul>
                <Button variant="secondary" size="small" disabled>{t('msm.cx.admin.apply')}</Button>
              </div>
            </div>
          </Card>

          <Card title={t('msm.cx.alerts.title')} lead={t('msm.cx.alerts.lead')}>
            <ul className="msm-cx-list msm-cx-list--stack">
              {CONCEPT_ALERTS.map((c) => {
                const x = t(`msm.af.cx.${c}`, { returnObjects: true }) as string[];
                return (
                  <li key={c}>
                    <b>{x[0]}</b>
                    <span>{x[1]}</span>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title={t('msm.cx.stock.title')} lead={t('msm.cx.stock.lead')}>
            <div className="msm-cx-cols">
              {(['waste', 'shrink'] as const).map((k) => (
                <div key={k} className="msm-cx-stat">
                  <span>{t(`msm.cx.stock.${k}`)}</span>
                  <b>– %</b>
                </div>
              ))}
              <div className="msm-cx-stat">
                <span>{t('msm.cx.stock.code')}</span>
                <b>{t('msm.cx.stock.codeSample')}</b>
              </div>
            </div>
            <Tag size="small" status="neutral">{t('msm.cx.backlog')}</Tag>
          </Card>
        </div>
      </div>
    </div>
  );
}
