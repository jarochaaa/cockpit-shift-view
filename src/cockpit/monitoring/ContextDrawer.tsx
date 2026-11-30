import { useCallback, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../cape/Button';
import { Select } from '../../cape/Select';
import { Tag } from '../../cape/Tag';
import { CONTEXT_KINDS, MESSAGE_MAX, isMockKind } from '../../domain/context';
import type { ContextItem, ContextKind } from '../../domain/context';
import { Drawer } from '../prod/Drawers';

type Draft = Omit<ContextItem, 'id' | 'visible'>;
const EMPTY: Draft = { kind: 'campaign', title: '', from: '', to: '', message: '', note: '' };

/** The fields of one item: used in place on every row and in the Add context form. */
function Fields({ v, onChange, idp }: { v: Draft; onChange: (patch: Partial<Draft>) => void; idp: string }) {
  const { t } = useTranslation();
  return (
    <div className="msm-cx__grid">
      <label className="msm-cx__f msm-cx__f--wide" htmlFor={`${idp}-t`}>
        <span>{t('msm.ctx.fTitle')}</span>
        <input id={`${idp}-t`} className="msm-cx__input" value={v.title} maxLength={60} onChange={(e) => onChange({ title: e.target.value })} />
      </label>
      <label className="msm-cx__f" htmlFor={`${idp}-k`}>
        <span>{t('msm.ctx.fKind')}</span>
        <Select id={`${idp}-k`} value={v.kind} onChange={(k) => onChange({ kind: k as ContextKind })} options={CONTEXT_KINDS.map((k) => ({ value: k, label: `${t(`msm.ctx.kind.${k}`)}${isMockKind(k) ? ` · ${t('msm.ctx.mock')}` : ''}` }))} />
      </label>
      <label className="msm-cx__f" htmlFor={`${idp}-f`}>
        <span>{t('msm.ctx.fFrom')}</span>
        <input id={`${idp}-f`} type="date" className="msm-cx__input" value={v.from} onChange={(e) => onChange({ from: e.target.value, to: v.to && v.to < e.target.value ? e.target.value : v.to })} />
      </label>
      <label className="msm-cx__f" htmlFor={`${idp}-e`}>
        <span>{t('msm.ctx.fTo')}</span>
        <input id={`${idp}-e`} type="date" className="msm-cx__input" value={v.to} min={v.from || undefined} onChange={(e) => onChange({ to: e.target.value })} />
      </label>
      <label className="msm-cx__f msm-cx__f--wide" htmlFor={`${idp}-m`}>
        <span>
          {t('msm.ctx.fMessage')} <small>{t('msm.ctx.count', { n: v.message.length, max: MESSAGE_MAX })}</small>
        </span>
        <input id={`${idp}-m`} className="msm-cx__input" value={v.message} maxLength={MESSAGE_MAX} onChange={(e) => onChange({ message: e.target.value })} />
      </label>
      <label className="msm-cx__f msm-cx__f--wide" htmlFor={`${idp}-n`}>
        <span>{t('msm.ctx.fNote')}</span>
        <input id={`${idp}-n`} className="msm-cx__input" value={v.note} onChange={(e) => onChange({ note: e.target.value })} />
      </label>
    </div>
  );
}

/** Edit context: show or hide each forecast item, edit it in place and add new ones. Saved on every change (localStorage). */
export function ContextDrawer({ items, onChange, onClose: close }: { items: ContextItem[]; onChange: (v: ContextItem[]) => void; onClose: () => void }) {
  const { t } = useTranslation();
  // The Drawer re-focuses itself whenever onClose changes: keep it stable so typing in a field never loses focus.
  const closeRef = useRef(close);
  closeRef.current = close;
  const onClose = useCallback(() => closeRef.current(), []);
  const uid = useId();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const patch = (id: string, p: Partial<ContextItem>) => onChange(items.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const valid = draft.title.trim() !== '' && draft.from !== '' && draft.message.trim() !== '';
  const add = () => {
    if (!valid) return;
    onChange([...items, { ...draft, title: draft.title.trim(), message: draft.message.trim(), note: draft.note.trim(), to: draft.to || draft.from, id: `u${Date.now().toString(36)}`, visible: true }]);
    setDraft(EMPTY);
    setAdding(false);
  };
  return (
    <Drawer
      wide
      title={t('msm.ctx.drawer')}
      onClose={onClose}
      closeLabel={t('msm.am.close')}
      footer={
        <Button variant="tertiary" status="inverse" onClick={onClose}>
          {t('msm.am.close')}
        </Button>
      }
    >
      <div className="msm-cx">
        <p className="msm-cx__intro">{t('msm.ctx.intro')}</p>
        {items.length === 0 && <p className="msm-cx__intro">{t('msm.ctx.empty')}</p>}
        <ul className="msm-cx__list">
          {items.map((it) => (
            <li key={it.id} className={`msm-cx__item${it.visible ? '' : ' is-off'}`}>
              <div className="msm-cx__head">
                <Tag size="small" status={isMockKind(it.kind) ? 'neutral' : 'branded'}>
                  {t(`msm.ctx.kind.${it.kind}`)}
                  {isMockKind(it.kind) ? ` · ${t('msm.ctx.mock')}` : ''}
                </Tag>
                <label className="msm-cx__switch">
                  <span>{t('msm.ctx.visible')}</span>
                  <input type="checkbox" role="switch" className="msm-switch" aria-label={t('msm.ctx.show', { title: it.title })} checked={it.visible} onChange={(e) => patch(it.id, { visible: e.target.checked })} />
                </label>
              </div>
              <Fields v={it} idp={`${uid}-${it.id}`} onChange={(p) => patch(it.id, p)} />
              <div className="msm-cx__foot">
                <Button size="small" variant="tertiary" status="inverse" aria-label={t('msm.ctx.remove', { title: it.title })} onClick={() => onChange(items.filter((x) => x.id !== it.id))}>
                  {t('msm.ctx.remove', { title: '' }).trim()}
                </Button>
              </div>
            </li>
          ))}
        </ul>
        {adding ? (
          <form className="msm-cx__item msm-cx__new" onSubmit={(e) => (e.preventDefault(), add())} aria-label={t('msm.ctx.addTitle')}>
            <h3>{t('msm.ctx.addTitle')}</h3>
            <Fields v={draft} idp={`${uid}-new`} onChange={(p) => setDraft({ ...draft, ...p })} />
            <div className="msm-cx__foot">
              <Button size="small" variant="tertiary" status="inverse" onClick={() => (setAdding(false), setDraft(EMPTY))}>
                {t('msm.ctx.cancel')}
              </Button>
              <Button size="small" variant="primary" type="submit" disabled={!valid}>
                {t('msm.ctx.save')}
              </Button>
            </div>
          </form>
        ) : (
          <Button variant="secondary" status="inverse" className="msm-cx__add" onClick={() => setAdding(true)}>
            {t('msm.ctx.add')}
          </Button>
        )}
      </div>
    </Drawer>
  );
}
