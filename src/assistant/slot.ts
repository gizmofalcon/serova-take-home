import { useSyncExternalStore } from 'react';

/* Places in Sage's column that the page renders into through portals: the intro at the top (a page's opening words
   in the care team's voice, and on Today the greeting) and the reading note below it (the section in view, from
   Section.tsx). The column registers them; the page waits until they're there. */
function makeSlot() {
  let element: HTMLElement | null = null;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return {
    set(next: HTMLElement | null) {
      if (next === element) return;
      element = next;
      listeners.forEach((listener) => listener());
    },
    subscribe,
    get: () => element,
  };
}

const reading = makeSlot();
const intro = makeSlot();

export const setSageSlot = reading.set;
export const useSageSlot = () => useSyncExternalStore(reading.subscribe, reading.get);
export const setSageIntroSlot = intro.set;
export const useSageIntroSlot = () => useSyncExternalStore(intro.subscribe, intro.get);
