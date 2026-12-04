import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

/* Motion, after Emil Kowalski: a strong ease-out for anything arriving or answering a press, ease-in-out for anything
   moving from one place to another on screen, nothing slower than it needs to be, exits quicker than entrances, and
   only opacity for people who ask for reduced motion. The same curves and durations are CSS variables in tokens.css;
   this file is for the few things CSS can't do alone (a chart easing between values, a popover that plays its exit). */

/** The maths of CSS cubic-bezier(), so JavaScript eases on the same curves as the stylesheet. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const xAt = (t: number) => ((ax * t + bx) * t + cx) * t;
  const yAt = (t: number) => ((ay * t + by) * t + cy) * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    // bisection: a few more steps than Newton's method, but it never wanders
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 24; i++) {
      if (xAt(t) < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return yAt(t);
  };
}

/** --ease-in-out: something already on screen moving to a new place or size. (Arrivals and presses use --ease-out,
    cubic-bezier(0.23, 1, 0.32, 1), in CSS.) */
export const easeInOut = cubicBezier(0.77, 0, 0.175, 1);

/** Milliseconds, matching the --dur-* variables. */
export const DURATION = { press: 140, popover: 180, exit: 140, page: 280, chart: 420, toast: 2600 } as const;

const REDUCED = '(prefers-reduced-motion: reduce)';
export const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia(REDUCED).matches;

export function useReducedMotion(): boolean {
  return useSyncExternalStore((onChange) => {
    const query = matchMedia(REDUCED);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, prefersReducedMotion);
}

/** A number that eases toward `target`. A new target mid-way starts from wherever the number is, so nothing jumps. */
export function useTween(target: number, { duration = DURATION.chart, ease = easeInOut } = {}): number {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    if (reduced || current.current === target) {
      current.current = target;
      setValue(target);
      return;
    }
    const from = current.current;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const progress = Math.min(1, (now - start) / duration);
      current.current = from + (target - from) * ease(progress);
      setValue(current.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, duration, ease, reduced]);
  return value;
}

/** Keeps something mounted for `exitMs` after `open` turns false, so it can play its exit (data-state="closed"). */
export function usePresence(open: boolean, exitMs: number = DURATION.exit): boolean {
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);
  useEffect(() => {
    if (open || !present) return;
    const timer = setTimeout(() => setPresent(false), prefersReducedMotion() ? 0 : exitMs);
    return () => clearTimeout(timer);
  }, [open, present, exitMs]);
  return present;
}

/** Delays for things arriving one after another. Each gap is a little shorter than the last (40, 35, 30 … ms), so a
    long page settles quickly instead of ticking in. */
export function stagger(index: number): number {
  let delay = 0;
  for (let i = 1; i <= index; i++) delay += Math.max(15, 45 - 5 * i);
  return delay;
}
