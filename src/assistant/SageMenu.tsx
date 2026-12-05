import { useEffect, useRef, useState } from 'react';
import { Mark } from '../components/Logo';
import { useCase } from '../data/CaseContext';
import type { PageId } from '../lib/route';
import { askAbout, askAssistant, showToast } from '../state/portal';
import { labelOf } from './explain';
import { ASSISTANT } from './name';

/* Right-click anything Sage can explain (a chart, a point on it, a row, a step, a section) or some selected text, and
   this small menu offers to ask Sage about it; a selection can also be copied. In fields, on anything else, or with
   Shift held, the browser's own menu shows as usual. It opens where the pointer is (or by the focused thing, from
   the keyboard's menu key) and closes on Escape, a click elsewhere, or a scroll. */
type Menu = { x: number; y: number; label: string; element?: Element; text?: string };
const WIDTH = 264;

export function SageMenu({ page }: { page: PageId }) {
  const data = useCase();
  const [menu, setMenu] = useState<Menu | null>(null);
  const first = useRef<HTMLButtonElement>(null);
  const before = useRef<Element | null>(null);

  useEffect(() => {
    const onContext = (event: MouseEvent) => {
      const el = event.target as Element | null;
      if (event.shiftKey || !el || el.closest('input, textarea, select, [contenteditable="true"], .sage-menu')) return;
      const selection = getSelection();
      const text = selection?.toString().trim().replace(/\s+/g, ' ') ?? '';
      const thing = el.closest('[data-sage]');
      // from the keyboard's menu key the pointer position is 0,0: open by the focused thing instead
      const box = el.getBoundingClientRect();
      const [x, y] = event.clientX || event.clientY ? [event.clientX, event.clientY] : [box.left + 12, box.bottom + 4];
      let next: Menu | null = null;
      if (text && text.length <= 300 && selection?.containsNode(el, true)) next = { x, y, label: `“${text.length > 64 ? `${text.slice(0, 62)}…` : text}”`, text };
      else if (thing) next = { x, y, label: labelOf(thing.getAttribute('data-sage') ?? '', data), element: thing };
      if (!next) return;
      event.preventDefault();
      before.current = document.activeElement;
      setMenu(next);
    };
    document.addEventListener('contextmenu', onContext);
    return () => document.removeEventListener('contextmenu', onContext);
  }, [data]);

  useEffect(() => {
    if (!menu) return;
    first.current?.focus();
    const close = () => setMenu(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      close();
      (before.current as HTMLElement | null)?.focus?.();
    };
    const onPointer = (event: PointerEvent) => {
      if (!(event.target as Element).closest('.sage-menu')) close();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    addEventListener('scroll', close, { passive: true });
    addEventListener('resize', close);
    addEventListener('blur', close);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      removeEventListener('scroll', close);
      removeEventListener('resize', close);
      removeEventListener('blur', close);
    };
  }, [menu]);

  if (!menu) return null;

  const ask = () => {
    setMenu(null);
    if (menu.element) void askAbout(menu.element, data, page);
    else if (menu.text) void askAssistant(menu.text, data, page);
  };
  const copy = () => {
    setMenu(null);
    void navigator.clipboard?.writeText(menu.text ?? '').then(() => showToast('Copied'));
  };
  const left = Math.max(8, Math.min(menu.x, innerWidth - WIDTH - 8));
  const top = Math.max(8, Math.min(menu.y, innerHeight - (menu.text ? 120 : 84)));

  return (
    <div className="sage-menu" role="menu" aria-label={`Ask ${ASSISTANT}`} style={{ left, top, width: WIDTH }}>
      <button ref={first} type="button" role="menuitem" className="sage-menu-item" onClick={ask}>
        <Mark size={14} />
        <span className="sage-menu-text">
          <span className="sage-menu-action">Ask {ASSISTANT} about this</span>
          <span className="sage-menu-thing">{menu.label}</span>
        </span>
      </button>
      {menu.text && (
        <button type="button" role="menuitem" className="sage-menu-item plain" onClick={copy}>
          <span className="sage-menu-text">
            <span className="sage-menu-action">Copy</span>
          </span>
        </button>
      )}
    </div>
  );
}
