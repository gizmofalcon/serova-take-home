import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { MARK_BOX, MARK_STRIPES } from '../components/markPaths';
import { useReducedMotion } from '../lib/motion';
import { startFluid, type Fluid } from './fluid';

/* A live Sage orb at any size, drawn by fluid.ts: the one above Today's greeting, the one at the top of Sage's column,
   and the one in the floating button on a phone. All of them share one clock and one mood, so the hero can hand over
   to a smaller orb without a jump. `paused` stops one that's hidden. `awaken` starts it as Serova's mark (only the
   stripes, cut 1) and fills it in to the living orb, once, when it first appears (the sign-in splash). Where WebGL
   isn't available it's Serova's flat mark instead, its stripes shaded light to deep and parting a little as it
   breathes. */
export const REST_CUT = 0.14; // how deeply Serova's stripes slice the orb, from 0 (not at all) to 1 (only the stripes)

type Awaken = { delay: number; duration: number };
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export function LiveOrb({ size, paused = false, awaken }: { size: number; paused?: boolean; awaken?: Awaken }) {
  const holder = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fluid = useRef<Fluid | null>(null);
  const stopped = useRef(paused);
  const waking = useRef(awaken); // read once, when it first appears
  const reduced = useReducedMotion();
  stopped.current = paused;

  useLayoutEffect(() => {
    const el = holder.current;
    if (!el || !canvas.current) return;
    el.setAttribute('data-fluid', ''); // shown before it starts, so it draws at its size
    const wake = reduced ? undefined : waking.current;
    fluid.current = startFluid(canvas.current, { size, still: reduced, cut: wake ? 1 : REST_CUT });
    if (!fluid.current) el.removeAttribute('data-fluid');
    if (stopped.current) fluid.current?.pause();
    // awakening: the stripes fill in until only faint slices are left
    let frame = 0;
    if (fluid.current && wake) {
      const from = performance.now() + wake.delay;
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - from) / wake.duration));
        fluid.current?.setCut(1 + (REST_CUT - 1) * easeInOut(t));
        frame = t < 1 ? requestAnimationFrame(step) : 0;
      };
      frame = requestAnimationFrame(step);
    }
    return () => {
      cancelAnimationFrame(frame);
      fluid.current?.stop();
      fluid.current = null;
    };
  }, [size, reduced]);

  useLayoutEffect(() => {
    if (paused) fluid.current?.pause();
    else fluid.current?.play();
  }, [paused]);

  return (
    <span ref={holder} className="live-orb" style={{ '--size': `${size}px` } as CSSProperties} aria-hidden="true">
      <canvas ref={canvas} className="orb-fluid" />
      <svg className="orb-art" viewBox={`0 0 ${MARK_BOX} ${MARK_BOX}`} focusable="false">
        {MARK_STRIPES.map((d, i) => (
          <path key={i} d={d} style={stripe(i)} />
        ))}
      </svg>
    </span>
  );
}

/** Stripe i of the eight, for the flat mark: how far it moves out from the middle as it breathes in (-1 at the top, 1
    at the bottom), and how deep its shade is (0% at the top, 100% at the bottom). */
function stripe(i: number): CSSProperties {
  const last = MARK_STRIPES.length - 1;
  return { '--d': ((2 * i) / last - 1).toFixed(3), '--shade': `${Math.round((i / last) * 100)}%` } as CSSProperties;
}
