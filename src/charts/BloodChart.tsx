import { useState, type PointerEvent } from 'react';
import { Tip } from '../components/Tip';
import { useCase } from '../data/CaseContext';
import { dosesBy } from '../data/case';
import { addDays, dayMonth, daysBetween, shortMonth, toDate, weekdayDate } from '../lib/dates';
import { plural } from '../lib/format';
import { useWidth } from '../lib/useWidth';
import { usePortal } from '../state/portal';
import { nearestIndex, niceMax, runsOf } from './series';

/* Tumor DNA in blood, drawn calmly: one soft line with each value written where it sits, a pale band for the range the
   test can't measure, and an open circle in that band for each result that was too low to measure. The line breaks
   there instead of dropping to zero, because below detection isn't a measured zero.

   "full" is the Results chart, with its scale, months, doses and a Today line. "mini" is the small one on Today. */
type Variant = 'full' | 'mini';

export function BloodChart({ variant }: { variant: Variant }) {
  const data = useCase();
  const [ref, measured] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const full = variant === 'full';
  const lit = usePortal((s) => s.spotlight?.section === (full ? 'dna' : 'changed'));
  const blood = data.blood_monitoring;
  const results = blood.results;

  const width = measured;
  const H = full ? 240 : 104; // the plot, without the axis below it
  const L = full ? 40 : 4; // room for the scale on the left
  const R = full ? 10 : 6;
  const top = full ? 30 : 18;
  const axis = full ? 58 : 22;

  const first = addDays(results[0].date, -14);
  const last = addDays(data.request.review_date, 7);
  const span = daysBetween(first, last);
  const X = (day: string) => L + (daysBetween(first, day) / span) * (width - L - R);
  const values = results.map((r) => r.value).filter((v): v is number => v != null);
  const yMax = niceMax(Math.max(...values));
  const Y = (v: number) => H - (v / yMax) * (H - top);
  const limit = blood.detection_limit;
  const bandMid = (Y(limit) + Y(0)) / 2;
  const latest = results.findLast((r) => r.value != null);
  const firstMeasured = results.find((r) => r.value != null);

  const points = results.map((r) => ({ r, x: X(r.date), y: r.value == null ? bandMid : Y(r.value) }));
  const runs = runsOf(points.map((p) => (p.r.value == null ? null : p)));
  const xs = points.map((p) => p.x);

  const onMove = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
    setHover(nearestIndex(xs, event.clientX - box.left));
  };

  const shown = hover == null ? null : points[hover];
  const doses = dosesBy(data, shown?.r.date ?? data.as_of);

  return (
    <div className={`blood ${variant}`} ref={ref} data-sage="chart:blood">
      {measured > 0 && (
        <div className="blood-drawing" style={{ width, height: H + axis }}>
          <svg className="chart" width={width} height={H + axis} aria-hidden="true">
            {full &&
              [200, 400, 600]
                .filter((v) => v < yMax)
                .map((v) => (
                  <g key={v}>
                    <line className="b-grid" x1={L} x2={width - R} y1={Y(v)} y2={Y(v)} />
                    <text className="b-scale" x={L - 10} y={Y(v) + 4}>
                      {v}
                    </text>
                  </g>
                ))}

            <rect className="b-band" x={L} y={Y(limit)} width={width - L - R} height={Y(0) - Y(limit)} />
            {full && (
              <text className="b-band-label" x={L + 10} y={Y(0) - 7}>
                Below {limit} {blood.unit}, too low to measure
              </text>
            )}

            {runs.map((run, i) => (
              <g key={i}>
                <path
                  className="b-area"
                  d={`M${run[0].x} ${Y(limit)}${run.map((p) => `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')}L${run.at(-1)!.x.toFixed(1)} ${Y(limit)}Z`}
                />
                <path className="b-line" d={`M${run.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`} />
              </g>
            ))}

            {shown && <line className="b-cross" x1={shown.x} x2={shown.x} y1={top - 6} y2={H} />}

            {points.map((p, i) => {
              const isLatest = p.r === latest;
              const written = full || p.r === latest || p.r === firstMeasured;
              if (p.r.value == null) return <circle key={i} className="b-below" cx={p.x} cy={p.y} r={full ? 5 : 3.5} />;
              return (
                <g key={i}>
                  {isLatest && lit && <circle className="b-ring" cx={p.x} cy={p.y} r={full ? 13 : 10} />}
                  <circle className={`b-point${isLatest ? ' latest' : ''}`} cx={p.x} cy={p.y} r={(full ? 5 : 3.5) + (isLatest ? 2 : 0)} />
                  {written && (
                    <text className={`b-value${isLatest ? ' strong' : ''}`} x={p.x} y={p.y - (full ? 14 : 10)}>
                      {p.r.value}
                    </text>
                  )}
                </g>
              );
            })}

            {!full && latest && (
              <>
                <text className="b-edge" x={X(results[0].date)} y={H + 17}>
                  {dayMonth(results[0].date)}
                </text>
                <text className="b-edge end" x={X(latest.date)} y={H + 17}>
                  {dayMonth(latest.date)}
                </text>
              </>
            )}

            {full && (
              <>
                {months(first, last).map((m) => (
                  <text key={m.day} className="b-month" x={X(m.day)} y={H + 50}>
                    {m.label}
                  </text>
                ))}
                <text className="b-doses-label" x={X(data.doses[0].date) - 10} y={H + 21}>
                  Doses
                </text>
                {data.doses
                  .filter((d) => d.date <= last)
                  .map((d) => (
                    <circle key={d.id} className={`b-dose${d.status === 'planned' ? ' planned' : ''}`} cx={X(d.date)} cy={H + 17} r={3.5} />
                  ))}
                <line className="b-today" x1={X(data.as_of)} x2={X(data.as_of)} y1={top - 12} y2={H} />
                <text className="b-today-label" x={X(data.as_of) + 7} y={top - 2}>
                  Today
                </text>
              </>
            )}

            <rect className="hit" x={L} y={0} width={width - L - R} height={H} onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
            {/* each result can be pointed at or right-clicked on its own, for Sage */}
            {points.map((p, i) => (
              <circle
                key={`hit-${p.r.date}`}
                className="hit"
                cx={p.x}
                cy={p.y}
                r={full ? 12 : 9}
                data-sage={`blood:${p.r.date}`}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
              />
            ))}
          </svg>

          {shown && (
            <Tip x={shown.x} y={shown.y < 70 ? shown.y + 14 : shown.y - (full ? 22 : 14)} below={shown.y < 70} width={width}>
              <strong>{weekdayDate(shown.r.date)}</strong>
              {shown.r.value == null ? `Below ${limit} ${blood.unit}, too low to measure` : `${shown.r.value} ${blood.unit}`}
              <span className="tip-quiet">{doses === 0 ? 'Before the first dose' : `After ${plural(doses, 'dose')}`}</span>
            </Tip>
          )}
        </div>
      )}
      <div className="sr-only">
        <table>
          <caption>{blood.label}</caption>
          <tbody>
            {results.map((r) => (
              <tr key={r.date}>
                <th scope="row">{weekdayDate(r.date)}</th>
                <td>{r.value == null ? `below ${limit} ${blood.unit}, too low to measure` : `${r.value} ${blood.unit}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Month names along the axis, each in the middle of its visible days (at least ten of them). */
function months(first: string, last: string): { day: string; label: string }[] {
  const out: { day: string; label: string }[] = [];
  const start = toDate(first);
  for (let m = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)); m.toISOString().slice(0, 10) <= last; m.setUTCMonth(m.getUTCMonth() + 1)) {
    const monthStart = m.toISOString().slice(0, 10);
    const monthEnd = addDays(new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1)).toISOString().slice(0, 10), -1);
    const from = monthStart < first ? first : monthStart;
    const to = monthEnd > last ? last : monthEnd;
    const visible = daysBetween(from, to);
    if (visible < 10) continue;
    const mid15 = addDays(monthStart, 14);
    const day = mid15 < addDays(from, 6) ? addDays(from, 6) : mid15 > addDays(to, -4) ? addDays(to, -4) : mid15;
    out.push({ day, label: shortMonth(monthStart) });
  }
  return out;
}

