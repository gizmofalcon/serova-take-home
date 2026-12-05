import { useEffect, useRef, useSyncExternalStore } from 'react';
import { lensTarget, subscribeLens } from './lens';

/* The ring around the thing Sage is talking about (lens.ts says what). It glides from one thing to the next, stays on
   its thing as the page scrolls, and fades when there's nothing to mark; it never takes the pointer.

   Its corners follow the thing's own, 5px further out, so around a panel the ring runs parallel to the panel's edge
   all the way round (the panel's 18px corners take a 23px ring). A thing with square corners gets the UI's card
   corners; a small thing gets a circle. Like everything rounded, its corners are Apple's continuous ones (base.css). */
const PAD = 5;
const GLIDE_MS = 200;

/** A thing's own corner radius in px, or 0 if it has none. */
function cornerOf(el: Element, box: DOMRect): number {
  const value = getComputedStyle(el).borderTopLeftRadius;
  const radius = parseFloat(value) || 0;
  return value.trim().endsWith('%') ? (radius / 100) * Math.min(box.width, box.height) : radius;
}

export function SageLens() {
  const target = useSyncExternalStore(subscribeLens, lensTarget);
  const ring = useRef<HTMLDivElement>(null);
  const shown = useRef(false);

  useEffect(() => {
    const el = ring.current;
    if (!el) return;
    const off = () => {
      el.dataset.state = 'off';
      shown.current = false;
    };
    if (!target) return off();
    // glide from the last thing to this one; appear in place if nothing was marked
    if (shown.current) {
      el.classList.add('glide');
      setTimeout(() => el.classList.remove('glide'), GLIDE_MS);
    }
    const card = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--r-card')) || 10;

    const place = () => {
      if (!target.isConnected) return off();
      const box = target.getBoundingClientRect();
      const side = Math.max(box.width, box.height);
      const round = side < 44;
      const w = (round ? side : box.width) + PAD * 2;
      const h = (round ? side : box.height) + PAD * 2;
      el.style.transform = `translate(${(box.left + box.width / 2 - w / 2).toFixed(1)}px, ${(box.top + box.height / 2 - h / 2).toFixed(1)}px)`;
      el.style.width = `${w.toFixed(1)}px`;
      el.style.height = `${h.toFixed(1)}px`;
      el.style.borderRadius = `${(round ? w / 2 : (cornerOf(target, box) || card) + PAD).toFixed(1)}px`;
      el.toggleAttribute('data-round', round);
      el.dataset.state = 'on';
      shown.current = true;
    };

    place();
    let frame = 0;
    const again = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          place();
        });
    };
    addEventListener('scroll', again, { passive: true });
    addEventListener('resize', again);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', again);
      removeEventListener('resize', again);
    };
  }, [target]);

  return <div ref={ring} className="sage-lens" data-state="off" aria-hidden="true" />;
}
