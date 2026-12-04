import { useMemo, useSyncExternalStore } from 'react';
import { prefersReducedMotion } from './motion';

/* Pages live in the URL's hash (#/results), so the site works from any static host and the back button works.
   The request has two steps in the URL: #/request (write it) and #/request/review (check it). */
export type PageId = 'today' | 'results' | 'profile' | 'request' | 'scans' | 'care-team';
export type Step = 'compose' | 'review';
export type Route = { page: PageId; step: Step };

const PAGE_IDS: readonly string[] = ['today', 'results', 'profile', 'request', 'scans', 'care-team'];

export function parseHash(hash: string): Route {
  const [first = '', second = ''] = hash.replace(/^#\/?/, '').split('/');
  const page = PAGE_IDS.includes(first) ? (first as PageId) : 'today';
  return { page, step: page === 'request' && second === 'review' ? 'review' : 'compose' };
}

export function hrefTo(page: PageId, step: Step = 'compose'): string {
  if (page === 'today') return '#/';
  return `#/${page}${step === 'review' ? '/review' : ''}`;
}

const currentHash = () => (location.hash === '' || location.hash === '#' ? '#/' : location.hash);

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, currentHash);
  return useMemo(() => parseHash(hash), [hash]);
}

let pendingSection: string | null = null;

/** Goes to a page, and to one of its sections once the page has drawn. */
export function navigate(page: PageId, options: { step?: Step; section?: string } = {}) {
  const target = hrefTo(page, options.step);
  if (currentHash() === target) {
    if (options.section) scrollToSection(options.section);
    return;
  }
  pendingSection = options.section ?? null;
  location.hash = target;
}

/** The section a navigation asked for, once: the shell scrolls to it after the page renders. */
export function takePendingSection(): string | null {
  const section = pendingSection;
  pendingSection = null;
  return section;
}

export function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
}

/** Brings a section into view, gently, only if it isn't mostly on screen already. */
export function scrollIntoViewIfNeeded(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const box = el.getBoundingClientRect();
  if (box.top >= 0 && box.top < innerHeight * 0.55) return;
  scrollToSection(id);
}
