/* Helpers for drawing measurements that have gaps: null means "not measured", which is different from zero, so a line
   breaks at a gap instead of dropping to the floor. */

/** Splits points into runs of consecutive measured values. */
export function runsOf<T>(points: (T | null)[]): T[][] {
  const runs: T[][] = [];
  let run: T[] = [];
  for (const point of points) {
    if (point == null) {
      if (run.length) runs.push(run);
      run = [];
    } else run.push(point);
  }
  if (run.length) runs.push(run);
  return runs;
}

/** Values with each gap filled from its neighbours. Only used for where a shape passes while it moves between dates;
    at rest, a gap is still drawn as a gap. */
export function bridged(values: (number | null)[]): number[] {
  return values.map((v, i) => {
    if (v != null) return v;
    let a = i - 1;
    let b = i + 1;
    while (a >= 0 && values[a] == null) a--;
    while (b < values.length && values[b] == null) b++;
    const before = a >= 0 ? values[a] : null;
    const after = b < values.length ? values[b] : null;
    if (before != null && after != null) return (before + after) / 2;
    return before ?? after ?? 0;
  });
}

/** The value at a fractional position between two tests (2.5 is halfway from the third test to the fourth). */
export function valueAt(values: (number | null)[], at: number): number {
  const filled = bridged(values);
  const i = Math.max(0, Math.min(filled.length - 1, Math.floor(at)));
  const j = Math.min(filled.length - 1, i + 1);
  return filled[i] + (filled[j] - filled[i]) * (at - i);
}

/** How close a fractional position is to a test that wasn't measured: 1 on it, 0 a whole step away. */
export function gapWeight(values: (number | null)[], at: number): number {
  return values.reduce<number>((w, v, i) => (v == null ? Math.max(w, 1 - Math.abs(at - i)) : w), 0);
}

/** A rounded-up top for a scale: 680 becomes 700. */
export function niceMax(value: number, step = 100): number {
  return Math.ceil((value * 1.02) / step) * step;
}

/** The index of the item whose x is nearest to `x`. */
export function nearestIndex(xs: number[], x: number): number {
  let best = 0;
  xs.forEach((value, i) => {
    if (Math.abs(value - x) < Math.abs(xs[best] - x)) best = i;
  });
  return best;
}
