import { useMemo, type CSSProperties } from 'react';
import { Term } from '../components/Term';
import { FAMILIES, cellCounts, typeLabel, type CellIndex } from '../data/cells';
import { count } from '../lib/format';
import { focusCells, usePortal } from '../state/portal';

/* The cell map's margin: the five families with their counts (pick one to light it and see its cell types), and the
   four cell samples (pick one to see only its cells). Counts follow the chosen sample. */
export function CellControls({ index }: { index: CellIndex }) {
  const { family, sample } = usePortal((s) => s.cells);
  const counts = useMemo(() => cellCounts(index, sample), [index, sample]);
  const enriched = index.samples.filter((s) => s.enriched);

  return (
    <div className="cell-controls">
      <h3 className="aside-title">Cells by family</h3>
      <ul className="families">
        {FAMILIES.map((f, i) => (
          <li key={f.name}>
            <button
              type="button"
              className="family"
              data-sage={`family:${i}`}
              aria-pressed={family === i}
              data-dim={(family != null && family !== i) || undefined}
              onClick={() => focusCells({ family: family === i ? null : i })}
            >
              <i className="key" style={{ '--key': `var(--fam-${i + 1})` } as CSSProperties} aria-hidden="true" />
              <span className="family-name">{f.short}</span>
              <span className="num">{count(counts.byFamily[i])}</span>
            </button>
            {family === i && (
              <ul className="types">
                {f.types
                  .map((name) => ({ name, n: counts.byType[index.types.indexOf(name)] }))
                  .sort((a, b) => b.n - a.n)
                  .map((t) => (
                    <li key={t.name}>
                      <span>{typeLabel(t.name)}</span>
                      <span className="num">{count(t.n)}</span>
                    </li>
                  ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      <h3 className="aside-title">Cell samples</h3>
      <div className="chips" role="radiogroup" aria-label="Cell sample">
        <button type="button" role="radio" aria-checked={sample == null} className="chip" onClick={() => focusCells({ sample: null })}>
          All <span className="num">{count(index.n)}</span>
        </button>
        {index.samples.map((s, k) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={sample === k}
            className="chip"
            data-sage={`cell-sample:${k}`}
            onClick={() => focusCells({ sample: sample === k ? null : k })}
          >
            {s.letter} <span className="num">{count(counts.bySample[k])}</span>
          </button>
        ))}
      </div>
      {enriched.map((s) => (
        <p key={s.id} className="aside-text">
          {s.letter} was <Term id="enriched">enriched</Term> for cells that aren’t immune cells before it was measured.
        </p>
      ))}
    </div>
  );
}
