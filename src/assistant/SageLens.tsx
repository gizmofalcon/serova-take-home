import { useEffect, useRef, useSyncExternalStore } from 'react';
import { comparingLenses, LENS_STYLES, lensStyle, lensTarget, setLensStyle, subscribeLens } from './lens';

/* What marks the thing Sage is talking about (lens.ts says what). It glides from one thing to the next, stays on its
   thing as the page scrolls, and fades when there's nothing to mark. Small things get a circle, larger ones a rounded
   rectangle; it never takes the pointer. Six styles, while they're being compared:

   - ring: an outline with a soft halo.
   - corners: four viewfinder corners, so nothing is covered.
   - wash: a highlighter's tint over the thing.
   - spotlight: the rest of the page fades back (Sage's column stays above it).
   - focus: only the rest of the thing's panel fades back.
   - thread: a fine outline, and a line from the thing to Sage's words about it. */
const PAD = 5;
const GLIDE_MS = 200;

export function SageLens() {
  const target = useSyncExternalStore(subscribeLens, lensTarget);
  const style = useSyncExternalStore(subscribeLens, lensStyle);
  const ring = useRef<HTMLDivElement>(null);
  const threadSvg = useRef<SVGSVGElement>(null);
  const thread = useRef<SVGPathElement>(null);
  const knot = useRef<SVGCircleElement>(null);
  const shown = useRef(false);

  useEffect(() => {
    const el = ring.current;
    const svg = threadSvg.current;
    if (!el) return;
    const off = () => {
      el.dataset.state = 'off';
      if (svg) svg.dataset.state = 'off';
      shown.current = false;
    };
    if (!target) return off();
    // glide from the last thing to this one; appear in place if nothing was marked
    if (shown.current) {
      el.classList.add('glide');
      setTimeout(() => el.classList.remove('glide'), GLIDE_MS);
    }

    const place = () => {
      if (!target.isConnected) return off();
      const box = target.getBoundingClientRect();
      const round = Math.max(box.width, box.height) < 44;
      const w = (round ? Math.max(box.width, box.height) : box.width) + PAD * 2;
      const h = (round ? Math.max(box.width, box.height) : box.height) + PAD * 2;
      const x = box.left + box.width / 2 - w / 2;
      const y = box.top + box.height / 2 - h / 2;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      el.style.width = `${w.toFixed(1)}px`;
      el.style.height = `${h.toFixed(1)}px`;
      el.style.borderRadius = `${round ? w / 2 : 12}px`;
      // focus: the fade covers the thing's panel only, so it's cut to the panel
      const panel = style === 'focus' ? (target.closest('.panel') ?? target.closest('.section'))?.getBoundingClientRect() : null;
      el.style.clipPath = panel ? `inset(${(panel.top - y).toFixed(1)}px ${(x + w - panel.right).toFixed(1)}px ${(y + h - panel.bottom).toFixed(1)}px ${(panel.left - x).toFixed(1)}px round 18px)` : '';
      el.dataset.state = 'on';
      shown.current = true;
      if (style === 'thread') drawThread(el, svg, thread.current, knot.current);
      else if (svg) svg.dataset.state = 'off';
    };

    // while the ring glides (and Sage's words arrive), the thread follows it frame by frame
    let frame = 0;
    const until = performance.now() + GLIDE_MS + 120;
    const tick = () => {
      place();
      frame = performance.now() < until ? requestAnimationFrame(tick) : 0;
    };
    tick();
    const again = () => {
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        place();
      });
    };
    addEventListener('scroll', again, { passive: true });
    addEventListener('resize', again);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', again);
      removeEventListener('resize', again);
    };
  }, [target, style]);

  return (
    <>
      <div ref={ring} className="sage-lens" data-style={style} data-state="off" aria-hidden="true">
        {style === 'corners' && (
          <>
            <i className="lens-corner tl" />
            <i className="lens-corner tr" />
            <i className="lens-corner bl" />
            <i className="lens-corner br" />
          </>
        )}
      </div>
      <svg ref={threadSvg} className="sage-thread" data-state="off" aria-hidden="true">
        <path ref={thread} />
        <circle ref={knot} r={2.5} />
      </svg>
      {comparingLenses && <LensSwitcher />}
    </>
  );
}

/** A line from the marked thing's right side to where Sage's words about it begin, in Sage's column. */
function drawThread(ring: HTMLElement, svg: SVGSVGElement | null, path: SVGPathElement | null, knot: SVGCircleElement | null) {
  const sage = document.querySelector('.sage')?.getBoundingClientRect();
  if (!svg || !path || !knot || !sage) return;
  const from = ring.getBoundingClientRect();
  // whichever of Sage's words are showing: an answer, what the cursor is over, or the note for the section in view
  const words = [...document.querySelectorAll('.sage .answer, .sage .reading-note')].find((el) => el.getClientRects().length > 0)?.getBoundingClientRect();
  const [sx, sy] = [from.right, from.top + from.height / 2];
  const [ex, ey] = [sage.left - 4, words ? words.top + 11 : sage.top + 120];
  const pull = Math.max(40, (ex - sx) * 0.5);
  path.setAttribute('d', `M${sx.toFixed(1)} ${sy.toFixed(1)}C${(sx + pull).toFixed(1)} ${sy.toFixed(1)} ${(ex - pull).toFixed(1)} ${ey.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`);
  knot.setAttribute('cx', ex.toFixed(1));
  knot.setAttribute('cy', ey.toFixed(1));
  svg.dataset.state = ex > sx ? 'on' : 'off';
}

/** Only while comparing (?lens): the six styles, to switch between live. */
function LensSwitcher() {
  const style = useSyncExternalStore(subscribeLens, lensStyle);
  return (
    <div className="lens-switcher" role="radiogroup" aria-label="How Sage marks what it’s talking about">
      <span className="lens-switcher-label">Highlight</span>
      {LENS_STYLES.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={style === s.id} onClick={() => setLensStyle(s.id)}>
          {s.name}
        </button>
      ))}
    </div>
  );
}
