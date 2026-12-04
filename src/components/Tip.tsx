import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/* A chart's tooltip: a small card over the point being read. It appears at once (reading a chart is direct
   manipulation, so there's no delay), fades in the first time, then follows the pointer without animating. `x` and
   `y` are the point, in pixels from the chart's top left; the card sits above it (or below, near the top), centred
   on it and kept inside the chart's width. */
export function Tip({ x, y, width, children, below = false }: { x: number; y: number; width: number; children: ReactNode; below?: boolean }) {
  const card = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(0);
  useLayoutEffect(() => {
    const measured = card.current?.offsetWidth ?? 0;
    if (measured !== size) setSize(measured);
  });
  const left = Math.max(0, Math.min(width - size, x - size / 2));
  return (
    <div ref={card} className="tip" role="presentation" data-side={below ? 'below' : 'above'} style={{ left, top: y }}>
      {children}
    </div>
  );
}
