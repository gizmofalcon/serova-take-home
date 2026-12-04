import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useCase } from '../data/CaseContext';
import { defineTerm, type TermId } from '../data/terms';
import { Popover } from './Popover';

/* A word with a plain definition behind it (from data/terms.ts): a dotted underline, and a small card with the
   definition when the word is pressed, or after a short hover with a mouse. Screen readers hear the definition as the
   word's description, so nothing has to open for them. The card sits under the word, or over it near the bottom of
   the window, and always inside the window's width. It's drawn at the end of the page (a portal), since a card can't
   sit inside the paragraph its word is in.

   It's a span rather than a <button> so a phrase like "too low to measure" can wrap across lines with the text. */
const WIDTH = 272;
const HOVER_OPEN = 300; // passing over a word doesn't flash a card
const HOVER_CLOSE = 160; // time to move onto the card

type Place = { left: number; width: number } & ({ top: number } | { bottom: number });

export function Term({ id, children }: { id: TermId; children: ReactNode }) {
  const data = useCase();
  const { title, text } = defineTerm(id, data);
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);
  const word = useRef<HTMLSpanElement>(null);
  const pinned = useRef(false); // opened by a press: a hover leaving doesn't close it
  const timer = useRef(0);
  const description = useId();

  const close = useCallback(() => {
    pinned.current = false;
    setOpen(false);
  }, []);

  const measure = useCallback(() => {
    const box = word.current?.getBoundingClientRect();
    if (!box) return;
    const width = Math.min(WIDTH, innerWidth - 24);
    const left = Math.max(12, Math.min(innerWidth - width - 12, box.left + box.width / 2 - width / 2));
    setPlace(box.bottom > innerHeight - 170 ? { left, width, bottom: innerHeight - box.top + 8 } : { left, width, top: box.bottom + 8 });
  }, []);

  useLayoutEffect(() => {
    if (open) measure();
  }, [open, measure]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [open, measure]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const press = () => {
    clearTimeout(timer.current);
    if (open && pinned.current) close();
    else {
      pinned.current = true;
      setOpen(true);
    }
  };
  const hover = (next: boolean) => (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || pinned.current) return;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), next ? HOVER_OPEN : HOVER_CLOSE);
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    press();
  };

  return (
    <>
      <span
        ref={word}
        role="button"
        tabIndex={0}
        className="term"
        aria-expanded={open}
        aria-describedby={description}
        onClick={press}
        onKeyDown={onKey}
        onPointerEnter={hover(true)}
        onPointerLeave={hover(false)}
      >
        {children}
      </span>
      <span id={description} hidden>
        {title}: {text}
      </span>
      {createPortal(
        <Popover
          open={open && place !== null}
          onClose={close}
          anchor={word}
          label={title}
          className="term-pop"
          data-above={place && 'bottom' in place ? true : undefined}
          style={place ? (place as CSSProperties) : undefined}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
        >
          <p className="pop-title">{title}</p>
          <p className="pop-text">{text}</p>
        </Popover>,
        document.body,
      )}
    </>
  );
}
