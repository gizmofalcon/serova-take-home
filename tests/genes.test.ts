import { describe, expect, it } from 'vitest';
import { countBelow, dotRadius, geneRow, indexGenes, percentBelow, searchGenes } from '../src/data/genes';
import type { Genomics } from '../src/data/types';
import { bridged, gapWeight, runsOf, valueAt } from '../src/charts/series';

const raw: Genomics = {
  expression_unit: 'log2(TPM+1)',
  samples: [
    { id: 'RNA-A', label: 'A', timepoint: 'T0', specimen_group: 'x', method_note: 'short-read' },
    { id: 'RNA-F', label: 'F', timepoint: 'T1', specimen_group: 'y', method_note: 'short-read, lower tumor fraction' },
  ],
  genes: { ensembl_id: ['ENSG1.1', 'ENSG2.4', 'ENSG3.2', 'ENSG4.1'], gene: ['TP53', 'TP53', 'RB1', 'TPX2'], location: ['', '', '', ''] },
  expression: { 'RNA-A': [0, 2, 5, 0], 'RNA-F': [1, 0, 3, 0] },
};

describe('the gene table', () => {
  const index = indexGenes(raw);

  it('ranks a gene against every gene measured in the sample, zeros included', () => {
    expect(countBelow([0, 0, 2, 5], 2)).toBe(2);
    const rb1 = geneRow(index, 2);
    expect(rb1.below).toEqual([0.75, 0.75]); // more active than 3 of the 4 genes in each sample
    expect(percentBelow(rb1.below[0])).toBe('75%');
  });

  it('knows which samples hold less tumor, and how many genes read zero', () => {
    expect(index.samples.map((s) => [s.letter, s.group, s.lowTumor])).toEqual([
      ['A', 'surgery', false],
      ['F', 'biopsy', true],
    ]);
    expect(index.notFound).toEqual([2, 2]);
  });

  it('looks genes up by symbol, exact matches first, showing each record of a repeated symbol', () => {
    expect(searchGenes(index, 'tp53').map((m) => m.id)).toEqual(['ENSG1', 'ENSG2']);
    expect(searchGenes(index, 'TP').map((m) => m.symbol)).toEqual(['TP53', 'TP53', 'TPX2']);
    expect(searchGenes(index, 'T')).toEqual([]);
  });

  it('draws the top genes largest', () => {
    expect(dotRadius(0.999)).toBe(10);
    expect(dotRadius(0.5)).toBe(2.5);
    expect(dotRadius(0.99)).toBeGreaterThan(dotRadius(0.9));
  });
});

describe('measurements with gaps', () => {
  const arid1a = [7, 22, 38, null, 43];

  it('breaks a line at a test that was not done', () => {
    expect(runsOf(arid1a)).toEqual([[7, 22, 38], [43]]);
  });

  it('only bridges a gap for movement, and knows when it is on one', () => {
    expect(bridged(arid1a)[3]).toBe(40.5);
    expect(valueAt(arid1a, 2.5)).toBeCloseTo(39.25);
    expect(gapWeight(arid1a, 3)).toBe(1);
    expect(gapWeight(arid1a, 4)).toBe(0);
  });
});
