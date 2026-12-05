import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Tip } from '../components/Tip';
import { FAMILIES, ISLAND_LABELS, type CellIndex } from '../data/cells';
import { useWidth } from '../lib/useWidth';
import { usePortal } from '../state/portal';

/* The cell map: 28,490 cells, each a dot placed near cells with similar RNA activity, coloured by family. Picking a
   family or a sample (in the margin, or by asking Sage) lights those cells and greys the rest; the change crossfades
   between two canvases so nothing flickers. Hover a dot to read its supplied label. */
type View = { width: number; height: number; scale: number; ox: number; oy: number };

function fit(bounds: CellIndex['bounds'], width: number, height: number, pad = 14): View {
  const scale = Math.min((width - 2 * pad) / (bounds.x1 - bounds.x0), (height - 2 * pad) / (bounds.y1 - bounds.y0));
  return {
    width,
    height,
    scale,
    ox: (width - scale * (bounds.x1 - bounds.x0)) / 2 - bounds.x0 * scale,
    oy: (height + scale * (bounds.y1 - bounds.y0)) / 2 + bounds.y0 * scale,
  };
}
const px = (v: View, x: number) => v.ox + x * v.scale;
const py = (v: View, y: number) => v.oy - y * v.scale;

type Focus = { family: number | null; sample: number | null };

/** A label's centre, moved in if the label would hang past either side of the map. */
const inside = (x: number, text: string, width: number) => {
  const half = text.length * 3.6 + 8;
  return Math.max(half, Math.min(width - half, x));
};
const isLit = (index: CellIndex, i: number, focus: Focus) =>
  (focus.family == null || index.family[i] === focus.family) && (focus.sample == null || index.sample[i] === focus.sample);

/** Reads the family colours from the stylesheet, so the canvas uses the same OKLCH tokens as everything else. */
function palette(element: HTMLElement) {
  const style = getComputedStyle(element);
  return {
    families: FAMILIES.map((_, f) => style.getPropertyValue(`--fam-${f + 1}`).trim() || 'gray'),
    muted: style.getPropertyValue('--faint').trim() || 'gray',
  };
}

function paint(canvas: HTMLCanvasElement, index: CellIndex, view: View, focus: Focus) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(view.width * ratio);
  canvas.height = Math.round(view.height * ratio);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, view.width, view.height);
  const colours = palette(canvas);
  const focusing = focus.family != null || focus.sample != null;
  const dot = (i: number, r: number) => {
    ctx.beginPath();
    ctx.arc(px(view, index.x[i]), py(view, index.y[i]), r, 0, Math.PI * 2);
    ctx.fill();
  };
  // the cells that aren't lit go underneath, in grey
  if (focusing) {
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = colours.muted;
    for (let i = 0; i < index.n; i++) if (!isLit(index, i, focus)) dot(i, 1.2);
  }
  ctx.globalAlpha = focusing ? 0.72 : 0.6;
  for (let i = 0; i < index.n; i++) {
    if (!isLit(index, i, focus)) continue;
    ctx.fillStyle = colours.families[index.family[i]];
    dot(i, focusing ? 1.5 : 1.25);
  }
  ctx.globalAlpha = 1;
}

/** Cells bucketed by where they land on screen, so hovering finds the nearest one quickly. */
function bucketsOf(index: CellIndex, view: View, size = 12) {
  const cols = Math.ceil(view.width / size);
  const rows = Math.ceil(view.height / size);
  const cells: number[][] = Array.from({ length: cols * rows }, () => []);
  for (let i = 0; i < index.n; i++) {
    const c = Math.min(cols - 1, Math.max(0, Math.floor(px(view, index.x[i]) / size)));
    const r = Math.min(rows - 1, Math.max(0, Math.floor(py(view, index.y[i]) / size)));
    cells[r * cols + c].push(i);
  }
  return { cols, rows, size, cells };
}

export function CellMap({ index }: { index: CellIndex }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const focus = usePortal((s) => s.cells);
  const height = Math.round(Math.min(500, Math.max(300, width * 0.52)));
  const view = useMemo(() => fit(index.bounds, width || 1, height), [index, width, height]);
  const buckets = useMemo(() => (width ? bucketsOf(index, view) : null), [index, view, width]);
  const layers = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)];
  const front = useRef(0);
  const [shown, setShown] = useState(0);
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null);

  // draw the new state on the hidden canvas, then crossfade to it
  useEffect(() => {
    if (!width) return;
    const next = 1 - front.current;
    const canvas = layers[next].current;
    if (!canvas) return;
    paint(canvas, index, view, focus);
    front.current = next;
    setShown(next);
    // `layers` holds refs, which never change, so it isn't listed
  }, [index, view, focus, width]);

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!buckets) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const c0 = Math.floor(x / buckets.size);
    const r0 = Math.floor(y / buckets.size);
    let best = -1;
    let bestDistance = 64; // within 8 px
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        if (r < 0 || c < 0 || r >= buckets.rows || c >= buckets.cols) continue;
        for (const i of buckets.cells[r * buckets.cols + c]) {
          if (!isLit(index, i, focus)) continue;
          const d = (px(view, index.x[i]) - x) ** 2 + (py(view, index.y[i]) - y) ** 2;
          if (d < bestDistance) [best, bestDistance] = [i, d];
        }
      }
    }
    setHover(best < 0 ? null : { i: best, x: px(view, index.x[best]), y: py(view, index.y[best]) });
  };

  const labels = [
    ...FAMILIES.flatMap((f, family) => (f.label ? [{ family, text: f.short, at: f.label }] : [])),
    ...ISLAND_LABELS,
  ];

  return (
    <div className="cell-map" ref={ref} style={{ height }} data-sage="chart:cells" onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
      {[0, 1].map((layer) => (
        <canvas key={layer} ref={layers[layer]} className="cell-layer" data-shown={shown === layer || undefined} style={{ width, height }} aria-hidden="true" />
      ))}
      {width > 0 &&
        labels.map((label) => (
          <span
            key={label.text}
            className="cell-label"
            data-dim={(focus.family != null && focus.family !== label.family) || undefined}
            style={{ left: inside(px(view, label.at[0]), label.text, width), top: py(view, label.at[1]) } as CSSProperties}
          >
            {label.text}
          </span>
        ))}
      {hover && (
        <>
          <i className="cell-ring" style={{ left: hover.x, top: hover.y }} />
          <Tip x={hover.x} y={hover.y < 70 ? hover.y + 12 : hover.y - 10} below={hover.y < 70} width={width}>
            <strong>{index.types[index.type[hover.i]]}</strong>
            {FAMILIES[index.family[hover.i]].name}, cell sample {index.samples[index.sample[hover.i]].letter}
          </Tip>
        </>
      )}
    </div>
  );
}
