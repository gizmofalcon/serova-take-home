import type { CSSProperties } from 'react';
import { percentBelow, type GeneIndex, type GeneRow } from '../data/genes';
import { count } from '../lib/format';
import { GROUP_LABEL } from './GeneGrid';

/* Where one gene sits in each sample: a track from the least active gene to the most active, with the genes not found
   in that sample hatched at the left, and the gene's place marked. It is the dot grid's number, drawn out. */
export function GeneRanks({ index, row }: { index: GeneIndex; row: GeneRow }) {
  return (
    <figure className="ranks">
      <figcaption className="ranks-head">
        <span className="ranks-title">Where {row.symbol} sits among all {count(index.count)} genes</span>
        <span className="ranks-key">
          <span>
            <i className="swatch hatch" aria-hidden="true" />
            Not found in the sample
          </span>
          <span>
            <i className="swatch found" aria-hidden="true" />
            Found
          </span>
        </span>
      </figcaption>
      <ol className="ranks-rows">
        {index.samples.map((sample, s) => {
          const notFound = index.notFound[s] / index.count;
          const at = row.below[s];
          const right = at > 0.5;
          return (
            <li key={sample.id} className="rank" data-sage={`gene:${row.at}:${s}`}>
              <span className="rank-sample">
                <span className="rank-letter">{sample.letter}</span>
                <span className="rank-group">{GROUP_LABEL[sample.group]}</span>
              </span>
              <span className="rank-track" style={{ '--not-found': `${(notFound * 100).toFixed(2)}%`, '--at': `${(at * 100).toFixed(2)}%` } as CSSProperties}>
                <i className="rank-band hatch" />
                <i className="rank-band found" />
                <i className="rank-mark" />
                <span className={`rank-value${right ? ' left' : ''}`}>{percentBelow(at)}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <div className="ranks-axis" aria-hidden="true">
        <span>Least active</span>
        <span>Most active</span>
      </div>
    </figure>
  );
}
