import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { useCase } from '../data/CaseContext';
import { dosesBy } from '../data/case';
import { dayMonth } from '../lib/dates';
import { plural } from '../lib/format';
import { useTween } from '../lib/motion';
import { usePortal } from '../state/portal';
import { gapWeight, valueAt } from './series';

/* The immune response to all eight targets at once, as a soft rose: one rounded wedge per target, its area as large
   as the T cells that answered it. Pick a test date and the wedges ease to it. A test that wasn't done is hatched,
   at the size between its neighbours, and labelled "not measured"; a measured zero is a small open dot. */
const SIZE = 300;
const MAX = 230; // a little above the largest response (215), so the biggest wedge nearly fills the circle
const HALF_WEDGE = 19; // degrees either side of a wedge's middle

export function Rose() {
  const data = useCase();
  const { timepoints, targets } = data.immune_response;
  const last = timepoints.length - 1;
  const [at, setAt] = useState(last);
  const t = useTween(at);
  const [hover, setHover] = useState<number | null>(null);
  const spotlit = usePortal((s) => (s.spotlight?.section === 'changed' ? s.spotlight.gene : undefined));
  const focus = hover ?? (spotlit ? targets.findIndex((t) => t.gene === spotlit) : null);
  const hatch = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const c = SIZE / 2;
  const R = SIZE / 2 - 54;
  const r0 = 8;
  const radius = (v: number) => r0 + (R - r0) * Math.sqrt(Math.max(0, v) / MAX);
  const point = (r: number, deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  };
  const wedge = (r: number, mid: number) =>
    r - r0 < 1
      ? ''
      : `M${point(r0, mid - HALF_WEDGE)}L${point(r, mid - HALF_WEDGE)}A${r} ${r} 0 0 1 ${point(r, mid + HALF_WEDGE)}L${point(r0, mid + HALF_WEDGE)}A${r0} ${r0} 0 0 0 ${point(r0, mid - HALF_WEDGE)}Z`;

  const step = (event: KeyboardEvent, i: number) => {
    const next = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? i + 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? i - 1 : null;
    if (next == null) return;
    event.preventDefault();
    const clamped = Math.max(0, Math.min(last, next));
    setAt(clamped);
    buttons.current[clamped]?.focus();
  };

  const day = timepoints[at];
  const doses = dosesBy(data, day);

  return (
    <div className="rose" data-sage="chart:rose">
      <svg className="chart rose-figure" width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`Immune response to each target on ${dayMonth(day)}`}>
        <defs>
          <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line className="hatch-line" x1="0" y1="0" x2="0" y2="6" />
          </pattern>
        </defs>
        <circle className="rose-ring" cx={c} cy={c} r={R} />
        <circle className="rose-ring inner" cx={c} cy={c} r={radius(100)} />
        {targets.map((target, i) => {
          const mid = -90 + i * (360 / targets.length);
          const v = valueAt(target.values, t);
          const r = radius(v);
          const gap = gapWeight(target.values, t);
          const shown = target.values[Math.round(t)];
          const a = (mid * Math.PI) / 180;
          const cos = Math.cos(a);
          const sin = Math.sin(a);
          const lx = c + cos * (R + 20);
          const ly = c + sin * (R + 20) + (sin > 0.5 ? 10 : sin < -0.5 ? -8 : 0);
          const anchor = Math.abs(cos) < 0.3 ? 'middle' : cos > 0 ? 'start' : 'end';
          return (
            <g
              key={target.id}
              className="rose-petal"
              data-sage={`target:${target.gene}`}
              data-dim={(focus != null && focus >= 0 && focus !== i) || undefined}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
            >
              <path className="rose-wedge" d={wedge(r, mid)} style={{ opacity: 1 - gap }} />
              <path className="rose-wedge hatched" d={wedge(r, mid)} style={{ fill: `url(#${hatch})`, opacity: gap }} />
              {r - r0 < 1 && <circle className="rose-zero" cx={c + cos * (r0 + 5)} cy={c + sin * (r0 + 5)} r={2.5} />}
              <text className="rose-gene" x={lx} y={ly - 2} textAnchor={anchor}>
                {target.gene}
              </text>
              <text className="rose-value" x={lx} y={ly + 14} textAnchor={anchor}>
                {shown == null && gap > 0.5 ? 'not measured' : Math.round(v)}
              </text>
              <path className="rose-hit" d={wedge(R + 6, mid)} />
            </g>
          );
        })}
      </svg>

      <div className="rose-dates" role="radiogroup" aria-label="Test date">
        {timepoints.map((d, i) => (
          <button
            key={d}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={i === at}
            tabIndex={i === at ? 0 : -1}
            onClick={() => setAt(i)}
            onKeyDown={(event) => step(event, i)}
          >
            {dayMonth(d)}
          </button>
        ))}
      </div>
      <p className="rose-caption">{doses === 0 ? 'Before the first dose' : `After ${plural(doses, 'dose')}`}</p>
      <div className="sr-only">
        <table>
          <caption>Responding T cells per million blood cells, on {dayMonth(day)}</caption>
          <tbody>
            {targets.map((target) => (
              <tr key={target.id}>
                <th scope="row">{target.gene}</th>
                <td>{target.values[at] ?? 'not measured'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
