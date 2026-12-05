import { useState } from 'react';
import { Tip } from '../components/Tip';
import { useCase } from '../data/CaseContext';
import { addDays, dayMonth, daysBetween, weekdayDate } from '../lib/dates';
import { useWidth } from '../lib/useWidth';

/* Where care stands, as one line through the year: the steps that made the vaccine, the eight doses (six given), and
   a Today flag. What's done is drawn solid, what's planned is dotted and hollow. */
const H = 136; // the drawing's height
const Y = 72; // the line's height
const ROOMY = 680; // narrower than this, the step labels would touch, so they're left to the tooltips
const FLAG_W = 100; // the Today flag, a little over its width: with less room than this it hangs to the left of the line

const SHORT: Record<string, string> = {
  'Sequencing received': 'Sequencing in',
  'Vaccine design completed': 'Vaccine designed',
  'Manufacturing completed': 'Vaccine made',
};

type Hover = { x: number; title: string; detail: string };

export function Journey() {
  const data = useCase();
  const [ref, measured] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<Hover | null>(null);
  const width = measured;
  const compact = width < ROOMY;

  // the steps before the first dose; the doses tell the rest
  const steps = data.milestones.filter((m) => m.status === 'completed' && !/dose/i.test(m.label));
  const doses = data.doses;
  // the line runs from a little before the case opened to a little after the last planned dose
  const from = addDays(steps[0]?.date ?? doses[0].date, -12);
  const span = daysBetween(from, addDays(doses.at(-1)!.date, 12));
  const x = (day: string) => 12 + (daysBetween(from, day) / span) * (width - 24);
  const start = x(steps[0]?.date ?? doses[0].date);
  const end = x(doses.at(-1)!.date);
  const today = x(data.as_of);
  const firstDose = x(doses[0].date);
  // where the Today flag can't hang right, it hangs left; if that meets the "Doses" label, the numbered dots say it alone
  const flip = today + FLAG_W > width;
  const roomForDoses = !flip || today - FLAG_W > firstDose + 48;
  const hoverOn = (h: Hover) => ({ onPointerEnter: () => setHover(h), onPointerLeave: () => setHover(null) });

  return (
    <div className="journey" ref={ref} data-sage="chart:journey">
      {measured > 0 && (
        <div className="journey-drawing" style={{ width, height: compact ? H - 44 : H }}>
          <svg className="chart" width={width} height={compact ? H - 44 : H} aria-hidden="true">
            <line className="j-ahead" x1={start} x2={end} y1={Y} y2={Y} />
            <line className="j-done" x1={start} x2={today} y1={Y} y2={Y} />

            {steps.map((step, i) => {
              const sx = x(step.date);
              const up = i % 2 === 0;
              return (
                <g key={step.id}>
                  {!compact && <line className="j-tick" x1={sx} x2={sx} y1={up ? Y - 24 : Y + 7} y2={up ? Y - 7 : Y + 24} />}
                  <circle className="j-step" cx={sx} cy={Y} r={4} />
                  {!compact && (
                    <>
                      <text className="j-label" x={sx - 2} y={up ? Y - 47 : Y + 43}>
                        {SHORT[step.label] ?? step.label}
                      </text>
                      <text className="j-date" x={sx - 2} y={up ? Y - 31 : Y + 59}>
                        {dayMonth(step.date)}
                      </text>
                    </>
                  )}
                  <circle className="hit" cx={sx} cy={Y} r={12} data-sage={`milestone:${step.id}`} {...hoverOn({ x: sx, title: step.label, detail: weekdayDate(step.date) })} />
                </g>
              );
            })}

            {roomForDoses && (
              <>
                <line className="j-tick" x1={firstDose} x2={firstDose} y1={Y - 24} y2={Y - 9} />
                <text className="j-label" x={firstDose - 2} y={Y - 47}>
                  Doses
                </text>
              </>
            )}

            {doses.map((dose) => {
              const dx = x(dose.date);
              const planned = dose.status === 'planned';
              const detail = planned ? `Planned for ${weekdayDate(dose.date)}. Your treating team will confirm it.` : `Given ${weekdayDate(dose.date)}`;
              return (
                <g key={dose.id}>
                  <circle className={`j-dose${planned ? ' planned' : ''}`} cx={dx} cy={Y} r={compact ? 4.5 : 6} />
                  <text className="j-num" x={dx} y={Y + 25}>
                    {dose.number}
                  </text>
                  <circle className="hit" cx={dx} cy={Y} r={11} data-sage={`dose:${dose.id}`} {...hoverOn({ x: dx, title: `Dose ${dose.number}`, detail })} />
                </g>
              );
            })}

            <line className="j-today" x1={today} x2={today} y1={Y - 30} y2={Y + 12} />
          </svg>
          <span className="today-flag" data-flip={flip || undefined} style={{ left: today, top: Y - 30 }}>
            Today, {dayMonth(data.as_of)}
          </span>
          {hover && (
            <Tip x={hover.x} y={Y + 14} below width={width}>
              <strong>{hover.title}</strong>
              {hover.detail}
            </Tip>
          )}
        </div>
      )}
      <ol className="sr-only">
        {steps.map((s) => (
          <li key={s.id}>
            {s.label}, {weekdayDate(s.date)}
          </li>
        ))}
        {doses.map((d) => (
          <li key={d.id}>
            Dose {d.number}, {d.status === 'given' ? 'given' : 'planned for'} {weekdayDate(d.date)}
          </li>
        ))}
        <li>Today is {weekdayDate(data.as_of)}</li>
      </ol>
    </div>
  );
}
