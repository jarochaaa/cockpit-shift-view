import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, Ref } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

export interface PopoverTrigger {
  ref: Ref<HTMLButtonElement>;
  open: boolean;
  toggle: () => void;
  'aria-haspopup': 'dialog';
  'aria-expanded': boolean;
}

/**
 * Small Cape popover used by the Overview controls (date, time window, filters, sort).
 * Portalled and fixed to the trigger, kept inside the viewport. Closes on Escape (focus goes back to the trigger),
 * on an outside press and when focus leaves it. Children get `close` so a selection can dismiss it.
 */
export function Popover({ trigger, label, children, width = 300, className }: { trigger: (p: PopoverTrigger) => ReactNode; label: string; children: (close: () => void) => ReactNode; width?: number; className?: string }) {
  const { i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<CSSProperties>({});
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const close = useCallback((back = false) => {
    setOpen(false);
    if (back) btn.current?.focus();
  }, []);
  const place = useCallback(() => {
    const b = btn.current;
    if (!b) return;
    const r = b.getBoundingClientRect();
    const w = Math.min(width, window.innerWidth - 16);
    const left = Math.max(8, Math.min(i18n.dir() === 'rtl' ? r.left : r.right - w, window.innerWidth - w - 8));
    const below = r.bottom + 6;
    const room = window.innerHeight - below - 8;
    const above = r.top - 14;
    setPos(room < 320 && above > room ? { left, bottom: window.innerHeight - r.top + 6, maxHeight: above, width: w } : { left, top: below, maxHeight: room, width: w });
  }, [width, i18n]);
  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      const n = e.target as Node;
      if (!pop.current?.contains(n) && !btn.current?.contains(n)) close();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close(true);
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    window.addEventListener('resize', place);
    document.addEventListener('scroll', place, true);
    pop.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key);
      window.removeEventListener('resize', place);
      document.removeEventListener('scroll', place, true);
    };
  }, [open, close, place]);
  return (
    <>
      {trigger({ ref: btn, open, toggle: () => setOpen((o) => !o), 'aria-haspopup': 'dialog', 'aria-expanded': open })}
      {open &&
        createPortal(
          <div
            ref={pop}
            className={`msm-pop${className ? ` ${className}` : ''}`}
            role="dialog"
            aria-label={label}
            tabIndex={-1}
            dir={i18n.dir()}
            style={pos}
            onBlur={(e) => {
              const n = e.relatedTarget as Node | null;
              if (n && !pop.current?.contains(n) && !btn.current?.contains(n)) close();
            }}
          >
            {children(() => close(true))}
          </div>,
          document.querySelector('.cockpit--v2') ?? document.body,
        )}
    </>
  );
}
