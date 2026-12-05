import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Arrow } from '../components/Icon';
import { useCase } from '../data/CaseContext';
import type { PageId } from '../lib/route';
import { askAssistant, closeAssistant, portal, setFollow, setOrbPointed, toggleFollow, usePortal } from '../state/portal';
import { LiveOrb } from './LiveOrb';
import { ASSISTANT } from './name';
import { Answer, Reading } from './Panel';
import { setSageIntroSlot, setSageSlot } from './slot';

/* Sage's column, the right-hand side of a wide window: the conversation, while the middle keeps to the page's content.

   At the top of a page it opens with the page's words in the care team's voice (on Today, the greeting, with the orb
   large and breathing); as the page scrolls those condense away, the orb settles into the header, and Sage reads
   along: each section's note appears here as the section comes into view (Section.tsx renders the notes, and pages
   render their opening words, into the slots below). Right-click something on the page, or type below, and Sage
   answers here instead, until the answer is closed. Double-click the orb (or press Follow) and the orb leaves to
   follow the cursor, with a small card for whatever it's over (Companion.tsx); its place here waits until it's back.

   On a phone there's no column: Sage is the floating button and its sheet (Panel.tsx). */
const CONDENSE_AFTER = 160; // px of scrolling for the opening words to condense away

export function SageColumn({ page }: { page: PageId }) {
  const data = useCase();
  const { reading, note } = usePortal((s) => s.assistant);
  const follow = usePortal((s) => s.follow);
  const away = usePortal((s) => s.orbAway);
  const [text, setText] = useState('');
  const column = useRef<HTMLElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const answering = reading !== null || note !== null;

  // a status only while something is happening; at rest it's just the name. The last one stays while it folds away.
  const status = reading ? 'Reading your record' : follow ? 'Click anything to ask' : null; // the Follow button says it's following
  const [shownStatus, setShownStatus] = useState(status);
  if (status && status !== shownStatus) setShownStatus(status);

  // the opening words condense as the page scrolls (--p, 0 to 1), from their measured height (--intro-h)
  useLayoutEffect(() => {
    const el = column.current;
    const inner = intro.current;
    if (!el || !inner) return;
    let frame = 0;
    const condense = () => {
      frame = 0;
      el.style.setProperty('--p', Math.min(1, Math.max(0, scrollY / CONDENSE_AFTER)).toFixed(3));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(condense);
    };
    const size = new ResizeObserver(() => el.style.setProperty('--intro-h', `${inner.offsetHeight}px`));
    size.observe(inner);
    condense();
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', onScroll);
      size.disconnect();
    };
  }, []);

  // Escape closes an answer, then leaves follow mode
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const { assistant, follow: following } = portal.get();
      if (assistant.reading || assistant.note) closeAssistant();
      else if (following) setFollow(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const ask = (question: string) => {
    const q = question.trim();
    if (!q) return;
    setText('');
    void askAssistant(q, data, page);
  };
  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      ask(text);
    }
  };

  return (
    <aside ref={column} className="sage" data-page={page} data-busy={answering || undefined} aria-label={ASSISTANT}>
      <header className="sage-head">
        <span className="sage-orb-slot">
          <button
            type="button"
            className="sage-orb"
            data-dock-target
            data-hidden={away || undefined}
            inert={away}
            aria-label={`${ASSISTANT}. Press to ask; double-press to have ${ASSISTANT} follow your cursor`}
            onClick={() => field.current?.focus()}
            onDoubleClick={toggleFollow}
            onPointerEnter={() => setOrbPointed(true)}
            onPointerLeave={() => setOrbPointed(false)}
          >
            <LiveOrb size={64} />
          </button>
        </span>
        <div className="sage-title" data-status={status ? '' : undefined}>
          <p className="sage-name">{ASSISTANT}</p>
          <p className="sage-status">
            <span>{status ?? shownStatus}</span>
          </p>
        </div>
        <button type="button" className="sage-follow" aria-pressed={follow} title={`Or double-click ${ASSISTANT}`} onClick={toggleFollow}>
          {follow ? 'Following' : 'Follow'}
        </button>
      </header>

      <div className="sage-body">
        <div className="sage-intro">
          <div ref={(el) => {
            intro.current = el;
            setSageIntroSlot(el);
          }} className="sage-intro-inner" />
        </div>
        <div className="sage-answer" aria-live="polite">
          {reading && <Reading question={reading} />}
          {!reading && note && <Answer key={note.id} note={note} page={page} onClose={closeAssistant} />}
        </div>
        <div ref={setSageSlot} className="sage-reading" hidden={answering} />
      </div>

      <form
        className="assistant-ask sage-ask"
        onSubmit={(event) => {
          event.preventDefault();
          ask(text);
        }}
      >
        <label className="sr-only" htmlFor="sage-ask">
          Ask {ASSISTANT}
        </label>
        <textarea
          id="sage-ask"
          ref={field}
          rows={1}
          value={text}
          maxLength={300}
          placeholder={`Ask ${ASSISTANT}, or right-click anything`}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKey}
        />
        <button type="submit" className="send" aria-label="Ask" disabled={!text.trim()}>
          <Arrow />
        </button>
      </form>
    </aside>
  );
}
