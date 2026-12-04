import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { AssistantPanel } from '../assistant/Panel';
import { scrollToSection, takePendingSection, type Route } from '../lib/route';
import { portal } from '../state/portal';
import { Nav } from './Nav';
import { Toast } from './Toast';

/* The page: navigation on the left, the page's panels in the middle with a margin beside them, and Serova's panel,
   which slides in over the right when asked. Each page gets a fresh <main> that fades in; after a navigation the
   window is at the top (or at the section that was asked for) before anything is drawn, so nothing jumps. */
export function Shell({ route, children }: { route: Route; children: ReactNode }) {
  const main = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    portal.set({ spotlight: null });
    const section = takePendingSection();
    if (section) requestAnimationFrame(() => scrollToSection(section));
    else window.scrollTo({ top: 0 });
  }, [route.page, route.step]);

  return (
    <div className="shell">
      <a
        className="skip"
        href="#content"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
      >
        Skip to content
      </a>
      <Nav route={route} />
      <main ref={main} id="content" className="page" tabIndex={-1} key={`${route.page}/${route.step}`}>
        {children}
      </main>
      <AssistantPanel page={route.page} />
      <Toast />
    </div>
  );
}
