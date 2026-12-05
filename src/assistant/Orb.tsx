import { useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../lib/motion';
import { openAssistant, setOrbHome, setOrbPointed } from '../state/portal';
import { LiveOrb } from './LiveOrb';
import { ASSISTANT } from './name';

/* Sage at rest above the greeting on Today, on a phone: a live orb of slowly turning viridian cloud with Serova's
   stripes as faint slices through it (LiveOrb, drawn by fluid.ts), breathing at about six breaths a minute. (On a
   wide window the greeting and the orb open Sage's column instead.)

   As the page scrolls it flies into the floating Sage button at the top right: across the empty row beside it first,
   then up. It shrinks on the way and lands in the button's smaller orb, which shares its clock, so the hand-over
   doesn't show. Scrolling back lifts it out again; the flight follows the scroll, so it stops and reverses with it.
   Pressing it opens Sage. With reduced motion it fades instead of flying. */
const SIZE = 64; // px, the orb at rest
const DOCK_AFTER = 240; // px of scrolling to land
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** The visible place the orb flies to: the floating Sage button. */
const dockTarget = () => [...document.querySelectorAll<HTMLElement>('[data-dock-target]')].find((el) => el.getClientRects().length > 0) ?? null;

export function Orb() {
  const slot = useRef<HTMLDivElement>(null);
  const orb = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  const [landed, setLanded] = useState(false);

  useLayoutEffect(() => {
    const home = slot.current;
    const self = orb.current;
    if (!home || !self) return;
    let frame = 0;
    let wasLanded: boolean | null = null;

    const place = () => {
      frame = 0;
      const target = dockTarget();
      const mark = target?.querySelector('.live-orb');
      if (!target || !mark) return;
      const progress = Math.min(1, Math.max(0, scrollY / DOCK_AFTER));
      const t = reduced ? 0 : easeInOut(progress);
      const from = home.getBoundingClientRect();
      const to = mark.getBoundingClientRect();
      const across = to.left + to.width / 2 - (from.left + from.width / 2);
      const down = to.top + to.height / 2 - (from.top + from.height / 2);
      const phase = (start: number, length: number) => (reduced ? 0 : easeInOut(Math.min(1, Math.max(0, (progress - start) / length))));
      const x = across * phase(0, 0.8);
      const y = down * phase(0.2, 0.8);
      self.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${(1 + (to.width / SIZE - 1) * t).toFixed(4)})`;
      self.style.opacity = reduced ? String(1 - progress) : '';
      home.style.setProperty('--flight', t.toFixed(4));
      const now = progress >= 1;
      if (now !== wasLanded) {
        wasLanded = now;
        home.toggleAttribute('data-docked', now); // hidden in this frame, as the orb it lands in appears
        setOrbHome(!now);
        setLanded(now);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };

    place();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
      setOrbHome(true);
    };
  }, [reduced]);

  return (
    <div ref={slot} className="orb-slot">
      <button
        ref={orb}
        type="button"
        className="orb"
        aria-label={`Ask ${ASSISTANT}`}
        inert={landed}
        onClick={openAssistant}
        onPointerEnter={() => setOrbPointed(true)}
        onPointerLeave={() => setOrbPointed(false)}
      >
        <LiveOrb size={SIZE} paused={landed} />
      </button>
      <span className="orb-hint" aria-hidden="true">
        Ask {ASSISTANT}
      </span>
    </div>
  );
}
