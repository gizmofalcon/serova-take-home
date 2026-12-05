import { useState, type PointerEvent } from 'react';
import { useCase } from '../data/CaseContext';
import type { Target } from '../data/types';
import { daysBetween, dayMonth, shortMonth } from '../lib/dates';
import { useWidth } from '../lib/useWidth';
import { usePortal } from '../state/portal';
import { nearestIndex, runsOf } from './series';

/* Eight small charts, one per target, all on one scale so they can be compared at a glance. Move across any of them
   and all eight show the same test date. A gap is a test that wasn't done, bridged by a faint dotted line so the eye
   can follow without reading a value into it; a measured zero is an open dot on the floor. */
const MAX = 230; // shared top, a little above the largest response (215)
const H = 64;

export function ImmuneMultiples() {
  const data = useCase();
  const { timepoints, targets } = data.immune_response;
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? timepoints.length - 1;
  const lit = usePortal((s) => (s.spotlight?.section === 'immune' ? s.spotlight.gene : undefined));

  return (
    <div className="multiples-wrap" data-sage="chart:immune">
      <p className="multiples-date" aria-live="polite">
        On {dayMonth(timepoints[shown])}
      </p>
      <div className="multiples" onPointerLeave={() => setHover(null)}>
        {targets.map((target, i) => (
          <SmallChart key={target.id} target={target} order={i + 1} days={timepoints} hover={hover} shown={shown} onHover={setHover} lit={lit} />
        ))}
      </div>
      <div className="sr-only">
        <table>
          <caption>Responding T cells per million blood cells</caption>
          <thead>
            <tr>
              <th scope="col">Target</th>
              {timepoints.map((d) => (
                <th key={d} scope="col">
                  {dayMonth(d)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {targets.map((t) => (
              <tr key={t.id}>
                <th scope="row">{t.gene}</th>
                {t.values.map((v, i) => (
                  <td key={i}>{v ?? 'not measured'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type SmallProps = { target: Target; order: number; days: string[]; hover: number | null; shown: number; onHover: (i: number) => void; lit?: string };

function SmallChart({ target, order, days, hover, shown, onHover, lit }: SmallProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const offsets = days.map((d) => daysBetween(days[0], d));
  const X = (i: number) => 5 + (offsets[i] / offsets.at(-1)!) * (width - 10);
  const Y = (v: number) => H - 5 - (v / MAX) * (H - 12);
  const points = target.values.map((v, i) => (v == null ? null : { x: X(i), y: Y(v), v, i }));
  const runs = runsOf(points);
  const value = target.values[shown];
  const hasGap = target.values.some((v) => v == null);

  const onMove = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
    onHover(nearestIndex(days.map((_, i) => X(i)), event.clientX - box.left));
  };

  return (
    <div
      className="small-multiple"
      data-sage={`target:${target.gene}`}
      data-lit={lit === target.gene || undefined}
      data-quiet={(lit && lit !== target.gene) || undefined}
    >
      <div className="sm-head">
        <span className="sm-gene">{target.gene}</span>
        <span className="sm-target">Target {order}</span>
      </div>
      <p className="sm-value">
        {value == null ? (
          <span className="sm-missing">Not measured</span>
        ) : value === 0 ? (
          <>
            0<span className="sm-missing">, measured</span>
          </>
        ) : (
          value
        )}
      </p>
      <div className="sm-chart" ref={ref}>
        {width > 0 && (
          <svg className="chart" width={width} height={H + 20} aria-hidden="true">
            <line className="m-floor" x1={0} x2={width} y1={Y(0)} y2={Y(0)} />
            {runs.map((run, k) =>
              run.length > 1 ? (
                <g key={k}>
                  <path className="m-area" d={`M${run[0].x} ${Y(0)}${run.map((p) => `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')}L${run.at(-1)!.x.toFixed(1)} ${Y(0)}Z`} />
                  <path className="m-line" d={`M${run.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`} />
                </g>
              ) : null,
            )}
            {runs.slice(1).map((run, k) => {
              const a = runs[k].at(-1)!;
              const b = run[0];
              return <path key={`gap${k}`} className="m-bridge" d={`M${a.x} ${a.y}L${b.x} ${b.y}`} />;
            })}
            {hover != null && <line className="m-cross" x1={X(hover)} x2={X(hover)} y1={2} y2={Y(0)} />}
            {target.values.map((v, i) =>
              v == null ? (
                <g key={i}>
                  <circle className="m-dot missing" cx={X(i)} cy={Y(0)} r={3.5} />
                  <text className="m-note" x={X(i)} y={H + 16}>
                    not measured
                  </text>
                </g>
              ) : (
                <circle key={i} className={`m-dot${v === 0 ? ' zero' : ''}${i === shown ? ' shown' : ''}`} cx={X(i)} cy={Y(v)} r={i === shown ? 4 : 2.6} />
              ),
            )}
            {!hasGap && (
              <>
                <text className="m-month start" x={X(0)} y={H + 16}>
                  {shortMonth(days[0])}
                </text>
                <text className="m-month end" x={X(days.length - 1)} y={H + 16}>
                  {shortMonth(days.at(-1)!)}
                </text>
              </>
            )}
            <rect className="hit" x={0} y={0} width={width} height={H + 20} onPointerMove={onMove} onPointerDown={onMove} />
          </svg>
        )}
      </div>
    </div>
  );
}
