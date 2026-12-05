import { useEffect, useRef, type CSSProperties } from 'react';
import { Arrow } from '../components/Icon';
import { useCase } from '../data/CaseContext';
import { curly } from '../lib/format';
import { prefersReducedMotion } from '../lib/motion';
import type { PageId } from '../lib/route';
import { Mark } from '../components/Logo';
import { askAssistant, continueWithSage, pinThing, pointAt, portal, setFollow, setOrbAway, unpin, usePortal, type FollowCard } from '../state/portal';
import { followUps } from './answer';
import { LiveOrb } from './LiveOrb';
import { ASSISTANT } from './name';
import { Answer } from './Panel';

/* Follow mode. Sage's orb leaves its place at the top of Sage's column, shrinks, and follows the cursor, a little
   behind it. Pointing at something only marks it (the lens) and stirs the orb: that's what a click would ask about.
   A click (like an inspector's, it doesn't do what it usually would) opens a card on that thing. Sage reads for a
   moment, saying what it's reading, with the orb stirring faster; then the answer arrives a word at a time, with what
   can be done about it, what to ask next, and "Continue with Sage", which moves the conversation to Sage's column and
   sends the orb home. Escape closes the card, then stops following; so does the Follow button. */
const OFFSET = { x: 14, y: 18 }; // the orb sits just below and to the right of the pointer
const SMALL = 14; // px, the orb while it follows
const SETTLE_MS = 60; // the pointer rests this long on something before the lens moves to it
const GAP = 10;

/** What Sage says it's reading while it reads, from where its answer comes from: "Reading your immune results". */
function readingWhat(source?: string): string {
  if (!source) return 'Reading your record';
  if (/care team$/.test(source)) return 'Looking at your care team';
  return source.replace(/^From /, 'Reading ');
}

export function Companion({ page }: { page: PageId }) {
  const data = useCase();
  const follow = usePortal((s) => s.follow);
  const away = usePortal((s) => s.orbAway);
  const pin = usePortal((s) => s.followPin);
  const orb = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: -100, y: -100 });
  const pinnedTo = useRef<{ el: Element; dx: number; dy: number } | null>(null);
  const active = follow || away;

  // while following, Sage's card says what a thing is, so the charts' own tooltips step aside
  useEffect(() => {
    document.documentElement.toggleAttribute('data-following', follow);
    return () => document.documentElement.removeAttribute('data-following');
  }, [follow]);

  // while following: what the pointer is over, clicks that pin, and Escape
  useEffect(() => {
    if (!follow) return;
    let current: Element | null = null;
    let timer = 0;
    const thingAt = (el: Element | null) => (!el || el.closest('.sage, .companion-card, .sage-menu, .lens-switcher, .nav') ? null : el.closest('[data-sage]'));
    const consider = (thing: Element | null) => {
      if (thing === current) return;
      current = thing;
      clearTimeout(timer);
      timer = window.setTimeout(() => pointAt(thing), SETTLE_MS);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      pointer.current = { x: event.clientX, y: event.clientY };
      consider(thingAt(event.target as Element));
    };
    // the page can move under a still pointer
    const onScroll = () => consider(thingAt(document.elementFromPoint(pointer.current.x, pointer.current.y)));
    const onClick = (event: MouseEvent) => {
      const el = event.target as Element;
      if (el.closest('.sage, .companion-card, .sage-menu, .lens-switcher')) return;
      const thing = thingAt(el);
      if (!thing) return unpin(); // the navigation still works
      event.preventDefault();
      event.stopPropagation();
      const box = thing.getBoundingClientRect();
      pinnedTo.current = { el: thing, dx: event.clientX - box.left, dy: event.clientY - box.top };
      pinThing(thing, data, page);
    };
    // first in line (capture), so Escape unpins before anything else hears it
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('.sage-menu')) return;
      event.preventDefault();
      if (portal.get().followPin) unpin();
      else setFollow(false);
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey, true);
      removeEventListener('scroll', onScroll);
    };
  }, [follow, data, page]);

  // the orb's flight: out from Sage's place, after the pointer (or to a pinned card), and home again
  useEffect(() => {
    if (!active) return;
    const reduced = prefersReducedMotion();
    const at = { x: 0, y: 0, size: 32 };
    const cardAt = { left: Number.NaN, top: Number.NaN }; // eased too, so a card that grows glides rather than jumps
    const home = () => document.querySelector('.sage-orb')?.getBoundingClientRect() ?? null;
    const start = home();
    if (start) Object.assign(at, { x: start.left + start.width / 2, y: start.top + start.height / 2, size: start.width });
    let last = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { follow: following, followPin } = portal.get();
      const nest = home();
      let to: { x: number; y: number; size: number };
      if (following && followPin && pinnedTo.current?.el.isConnected) {
        const box = pinnedTo.current.el.getBoundingClientRect();
        to = { x: box.left + pinnedTo.current.dx + OFFSET.x, y: box.top + pinnedTo.current.dy + OFFSET.y, size: SMALL };
      } else if (following) {
        to = { x: pointer.current.x + OFFSET.x, y: pointer.current.y + OFFSET.y, size: SMALL };
      } else if (nest) {
        to = { x: nest.left + nest.width / 2, y: nest.top + nest.height / 2, size: nest.width };
      } else {
        setOrbAway(false);
        return;
      }
      // a quick follow, a calmer flight home
      const k = reduced ? 1 : 1 - Math.exp(-dt * (following ? 16 : 9));
      at.x += (to.x - at.x) * k;
      at.y += (to.y - at.y) * k;
      at.size += (to.size - at.size) * k;
      place(orb.current, card.current, at, cardAt, k);
      if (!following && Math.hypot(to.x - at.x, to.y - at.y) < 0.75 && Math.abs(to.size - at.size) < 0.5) {
        setOrbAway(false); // landed: Sage's own orb shows again
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active]);

  if (!active) return null;
  const open = follow && pin !== null;
  return (
    <>
      <div ref={orb} className="companion" aria-hidden="true">
        <LiveOrb size={32} />
      </div>
      <div
        ref={card}
        className="companion-card"
        data-open={open || undefined}
        data-pinned={open || undefined}
        role={open ? 'dialog' : undefined}
        aria-label={pin?.answer.question}
        aria-live="polite"
      >
        {open && !pin.ready && <Reading card={pin} />}
        {open && pin.ready && <Pinned card={pin} page={page} />}
      </div>
    </>
  );
}

/** Places the orb at its point, and the card beside it: to the right, or to the left where the right is Sage's
    column or the window's edge, and never past the bottom. The card eases to its place (k, as the orb does), except
    when it opens, where it simply appears. */
function place(orb: HTMLElement | null, card: HTMLElement | null, at: { x: number; y: number; size: number }, cardAt: { left: number; top: number }, k: number) {
  if (!orb) return;
  orb.style.transform = `translate(${(at.x - at.size / 2).toFixed(1)}px, ${(at.y - at.size / 2).toFixed(1)}px)`;
  orb.style.width = orb.style.height = `${at.size.toFixed(1)}px`;
  if (!card) return;
  if (!card.hasAttribute('data-open')) {
    cardAt.left = cardAt.top = Number.NaN;
    return;
  }
  const limit = (document.querySelector('.sage')?.getBoundingClientRect().left ?? innerWidth) - 12;
  const w = card.offsetWidth;
  const h = card.offsetHeight;
  let left = at.x + at.size / 2 + GAP;
  if (left + w > limit) left = at.x - at.size / 2 - GAP - w;
  left = Math.max(12, left);
  const top = Math.max(12, Math.min(innerHeight - 12 - h, at.y - 12));
  const opening = Number.isNaN(cardAt.left);
  cardAt.left = opening ? left : cardAt.left + (left - cardAt.left) * k;
  cardAt.top = opening ? top : cardAt.top + (top - cardAt.top) * k;
  card.style.transform = `translate(${cardAt.left.toFixed(1)}px, ${cardAt.top.toFixed(1)}px)`;
  card.dataset.placed = '';
}

/** While Sage reads: what was clicked, and what Sage is reading, with its mark scanning. */
function Reading({ card }: { card: FollowCard }) {
  return (
    <div key={card.id} className="cc-reading">
      <p className="answer-q">{card.answer.question}</p>
      <p className="reading-line">
        <Mark size={16} className="reading-mark" />
        {readingWhat(card.answer.source)}…
      </p>
    </div>
  );
}

/** The answer, arriving a word at a time; then what can be done about it, what to ask next, and the way into Sage's
    column, once the words are in. */
function Pinned({ card, page }: { card: FollowCard; page: PageId }) {
  const data = useCase();
  const sent = usePortal((s) => s.submission !== null);
  const { answer } = card;
  const next = followUps(answer, data, sent);
  const after = { '--i': curly(answer.body).split(/\s+/).length + 6 } as CSSProperties;
  return (
    <div key={card.id} className="cc-pinned">
      <Answer note={{ id: card.id, answer, added: false }} page={page} onClose={unpin} />
      {next.length > 0 && (
        <div className="offers cc-offers" style={after}>
          <p className="offers-label">You could also ask</p>
          {next.map((q) => (
            <button
              key={q}
              type="button"
              className="offer"
              onClick={() => {
                setFollow(false);
                void askAssistant(q, data, page);
              }}
            >
              {q}
            </button>
          ))}
        </div>
      )}
      <button type="button" className="btn sm cc-continue" style={after} onClick={() => continueWithSage(answer)}>
        Continue with {ASSISTANT}
        <Arrow size={13} />
      </button>
    </div>
  );
}
