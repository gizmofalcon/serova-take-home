import { useSyncExternalStore } from 'react';

/* Whether the window is wide enough for three columns: the navigation, the page, and Sage's column. Narrower, the
   navigation is a bar across the top and Sage opens from a floating button. The same 1100px as layout.css. */
const WIDE = '(min-width: 1100px)';

export const isWide = () => typeof matchMedia === 'function' && matchMedia(WIDE).matches;

export function useWide(): boolean {
  return useSyncExternalStore((onChange) => {
    const query = matchMedia(WIDE);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, isWide);
}
