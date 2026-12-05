import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { SectionId } from '../assistant/answer';
import { setSageEnergy } from '../assistant/fluid';
import { Companion } from '../assistant/Companion';
import { AssistantPanel } from '../assistant/Panel';
import { SageColumn } from '../assistant/SageColumn';
import { SageFab } from '../assistant/SageFab';
import { SageLens } from '../assistant/SageLens';
import { SageMenu } from '../assistant/SageMenu';
import { scrollToSection, takePendingSection, type Route } from '../lib/route';
import { useWide } from '../lib/useWide';
import { portal, setInView, usePortal } from '../state/portal';
import { Nav } from './Nav';
import { Toast } from './Toast';

/* The page: navigation on the left, the page's panels in the middle, and Sage's column on the right, which reads along
   with whichever section is in view. On a phone the navigation is a bar across the top and Sage is a floating button
   with a sheet. Each page gets a fresh <main> that fades in; after a navigation the window is at the top (or at the
   section that was asked for) before anything is drawn, so nothing jumps.

   The shell also keeps Sage's mood (how stirred its orbs are), the right-click menu, the ring that marks what Sage is
   talking about, and in follow mode the orb that follows the cursor with its card (Companion.tsx). */
export function Shell({ route, children }: { route: Route; children: ReactNode }) {
  const main = useRef<HTMLElement>(null);
  const wide = useWide();
  const energy = usePortal((s) =>
    s.assistant.reading || (s.followPin && !s.followPin.ready) ? 1 : s.assistant.note || s.followPin ? 0.55 : s.followOver ? 0.6 : s.follow ? 0.4 : s.orbPointed ? 0.35 : 0,
  );

  useLayoutEffect(() => {
    portal.set({ spotlight: null });
    const section = takePendingSection();
    if (section) requestAnimationFrame(() => scrollToSection(section));
    else window.scrollTo({ top: 0 });
  }, [route.page, route.step]);

  useReadAlong(route);

  useEffect(() => {
    setSageEnergy(energy);
  }, [energy]);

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
      {wide ? <SageColumn page={route.page} /> : <AssistantPanel page={route.page} />}
      {wide && <Companion page={route.page} />}
      <SageFab dock={route.page === 'today'} />
      <SageMenu page={route.page} />
      <SageLens />
      <Toast />
    </div>
  );
}

/** Which section is being read: the last one whose top has passed 40% of the way down the window (or the last one,
    at the very bottom of the page). Sage's column reads along with it. */
function useReadAlong(route: Route) {
  useLayoutEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const sections = [...document.querySelectorAll<HTMLElement>('main .section')];
      if (sections.length === 0) return setInView(null);
      const line = innerHeight * 0.4;
      const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
      let current = sections[0];
      for (const section of sections) if (section.getBoundingClientRect().top <= line) current = section;
      setInView((atBottom ? sections.at(-1)! : current).id as SectionId);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    // sections can arrive after the first frame (the profile waits for its data)
    const watch = new MutationObserver(onScroll);
    const page = document.getElementById('content');
    if (page) watch.observe(page, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
      watch.disconnect();
    };
  }, [route.page, route.step]);
}
