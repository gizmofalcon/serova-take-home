/* The lens: what marks the thing Sage is talking about. It's on whatever was right-clicked while the answer is open,
   and on whatever the cursor is over in follow mode. Anything can set it; SageLens.tsx draws it.

   It has six styles, being compared. Opening the portal with ?lens (or ?lens=corners and so on) shows a switcher to
   try them; without it, the ring is used. */
export type LensStyle = 'ring' | 'corners' | 'wash' | 'spotlight' | 'focus' | 'thread';

export const LENS_STYLES: { id: LensStyle; name: string }[] = [
  { id: 'ring', name: 'Ring' },
  { id: 'corners', name: 'Corners' },
  { id: 'wash', name: 'Highlighter' },
  { id: 'spotlight', name: 'Spotlight' },
  { id: 'focus', name: 'Focus' },
  { id: 'thread', name: 'Thread' },
];

const asked = typeof location === 'object' ? new URLSearchParams(location.search).get('lens') : null;
const known = (value: string | null): value is LensStyle => LENS_STYLES.some((s) => s.id === value);

/** Whether the switcher is out: the page was opened with ?lens. */
export const comparingLenses = asked !== null;

let target: Element | null = null;
let style: LensStyle = known(asked) ? asked : 'ring';
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

export function setLens(element: Element | null) {
  if (element === target) return;
  target = element;
  changed();
}

export function setLensStyle(next: LensStyle) {
  if (next === style) return;
  style = next;
  changed();
}

export const lensTarget = () => target;
export const lensStyle = () => style;

export function subscribeLens(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
