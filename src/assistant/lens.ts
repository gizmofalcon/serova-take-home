/* The lens: what marks the thing Sage is talking about. It's on whatever was right-clicked while the answer is open,
   and on whatever the cursor is over in follow mode. Anything can set it; SageLens.tsx draws it, as a ring. */
let target: Element | null = null;
const listeners = new Set<() => void>();

export function setLens(element: Element | null) {
  if (element === target) return;
  target = element;
  listeners.forEach((listener) => listener());
}

export const lensTarget = () => target;

export function subscribeLens(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
