import { useRef, useState, type CSSProperties, type FocusEvent, type PointerEvent } from 'react';
import { Cross } from '../components/Icon';
import { Tip } from '../components/Tip';
import { dotRadius, percentBelow, type GeneIndex, type GeneRow, type RnaSample, type SampleGroup } from '../data/genes';
import { count } from '../lib/format';

/* Gene activity as a grid: a row per gene, a column per RNA sample, grouped by when the sample was taken. A bigger dot
   means the gene is more active in that sample, against every gene measured there. Pick a gene's name to see where it
   sits in each sample below the grid; the target genes come first, genes looked up come after them. */
export type GridRow = GeneRow & { target?: number };

export const GROUP_LABEL: Record<SampleGroup, string> = { surgery: 'At surgery', biopsy: 'Biopsies', latest: 'Latest biopsy' };
const GROUP_ONE: Record<SampleGroup, string> = { surgery: 'at surgery', biopsy: 'biopsy', latest: 'latest biopsy' };

type Props = {
  index: GeneIndex;
  rows: GridRow[];
  selected: string | null;
  onSelect: (symbol: string) => void;
  onRemove: (at: number) => void;
};

type Hover = { row: GridRow; sample: RnaSample; s: number; x: number; y: number };

export function GeneGrid({ index, rows, selected, onSelect, onRemove }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  const groups = groupsOf(index.samples);

  const show = (row: GridRow, s: number) => (event: PointerEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    const box = wrap.current!.getBoundingClientRect();
    const dot = event.currentTarget.getBoundingClientRect();
    setHover({ row, sample: index.samples[s], s, x: dot.left + dot.width / 2 - box.left, y: dot.top - box.top - 6 });
  };
  const hide = () => setHover(null);

  return (
    <div className="gene-grid" ref={wrap} data-sage="chart:genes">
      <table>
        <caption className="sr-only">
          How active each gene is in each RNA sample, as the share of the {count(index.count)} genes measured there that are less active
        </caption>
        <colgroup>
          <col className="g-name" />
          {index.samples.map((s, i) => (
            <col key={s.id} className={i > 0 && s.group !== index.samples[i - 1].group ? 'g-col group-start' : 'g-col'} />
          ))}
          <col className="g-end" />
        </colgroup>
        <thead>
          <tr className="g-groups">
            <td />
            {groups.map((g) => (
              <th key={g.group} scope="colgroup" colSpan={g.count}>
                <span>{GROUP_LABEL[g.group]}</span>
              </th>
            ))}
            <td />
          </tr>
          <tr className="g-letters">
            <td />
            {index.samples.map((s, i) => (
              <th key={s.id} scope="col" abbr={`Sample ${s.letter}`} className={i > 0 && s.group !== index.samples[i - 1].group ? 'group-start' : undefined}>
                {s.letter}
              </th>
            ))}
            <td />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.at} data-selected={row.symbol === selected || undefined}>
              <th scope="row" data-sage={`gene:${row.at}`}>
                <button type="button" className="g-gene" aria-pressed={row.symbol === selected} onClick={() => onSelect(row.symbol)}>
                  <span className="g-symbol">{row.symbol}</span>
                  <span className="g-sub">{row.target ? `Target ${row.target}` : 'not a target'}</span>
                </button>
              </th>
              {row.below.map((share, s) => (
                <td key={s} className={s > 0 && index.samples[s].group !== index.samples[s - 1].group ? 'group-start' : undefined}>
                  <span
                    className={`g-dot${row.target ? '' : ' other'}`}
                    data-sage={`gene:${row.at}:${s}`}
                    style={{ '--r': `${dotRadius(share).toFixed(2)}px` } as CSSProperties}
                    tabIndex={0}
                    role="img"
                    aria-label={`${row.symbol} in sample ${index.samples[s].letter}: more active than ${percentBelow(share)} of genes measured there`}
                    onPointerEnter={show(row, s)}
                    onPointerLeave={hide}
                    onFocus={show(row, s)}
                    onBlur={hide}
                  />
                </td>
              ))}
              <td className="g-end">
                {!row.target && (
                  <button type="button" className="icon-button" aria-label={`Remove ${row.symbol}`} title="Remove" onClick={() => onRemove(row.at)}>
                    <Cross />
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="g-key" aria-hidden="true">
        {groupKey(index.samples)}
      </p>
      {hover && (
        <Tip x={hover.x} y={hover.y} width={wrap.current?.clientWidth ?? 0}>
          <strong>
            {hover.row.symbol} in sample {hover.sample.letter}, {GROUP_ONE[hover.sample.group]}
          </strong>
          More active than {percentBelow(hover.row.below[hover.s])} of the {count(index.count)} genes measured there.
          <span className="tip-quiet mono">
            {hover.row.values[hover.s].toFixed(2)} {index.unit}
          </span>
        </Tip>
      )}
    </div>
  );
}

function groupsOf(samples: RnaSample[]) {
  const groups: { group: SampleGroup; count: number }[] = [];
  for (const s of samples) {
    const last = groups.at(-1);
    if (last?.group === s.group) last.count++;
    else groups.push({ group: s.group, count: 1 });
  }
  return groups;
}

/** "A–D at surgery · E–F biopsies · G latest biopsy": on a phone, where the group names won't fit above. */
function groupKey(samples: RnaSample[]): string {
  const parts: string[] = [];
  for (let i = 0; i < samples.length; ) {
    let j = i;
    while (j + 1 < samples.length && samples[j + 1].group === samples[i].group) j++;
    const letters = i === j ? samples[i].letter : `${samples[i].letter}–${samples[j].letter}`;
    parts.push(`${letters} ${GROUP_LABEL[samples[i].group].toLowerCase()}`);
    i = j + 1;
  }
  return parts.join(' · ');
}

/** The dot sizes the key shows, for the top 1%, 5% and 15% of genes. */
export const KEY_SHARES = [0.99, 0.95, 0.85];
