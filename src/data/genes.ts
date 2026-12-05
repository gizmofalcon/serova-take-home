/* The gene table, made quick to ask questions of: for any gene in any of the seven RNA samples, how many of the
   74,628 genes measured there are less active. That share is what the profile page draws ("more active than 93% of
   the genes measured in sample A"). Zero is a recorded value, so genes not found in a sample count as less active
   than any gene that was found. Values are log2(TPM+1), as supplied. */
import type { Genomics } from './types';

export type SampleGroup = 'surgery' | 'biopsy' | 'latest';

export type RnaSample = {
  id: string; // "RNA-A"
  letter: string; // "A"
  group: SampleGroup;
  /** The sample holds less tumor, so tumor genes can read lower in it. */
  lowTumor: boolean;
  /** How it was prepared, as supplied ("short-read, shallow library"); "inferred" marks details worked out from the data. */
  note: string;
};

export type GeneIndex = {
  count: number;
  unit: string;
  samples: RnaSample[];
  symbols: string[];
  ids: string[]; // stable Ensembl IDs, without the version
  locations: string[];
  values: Float32Array[]; // one per sample, in gene order
  sorted: Float32Array[]; // the same values, ascending, for ranking
  notFound: number[]; // per sample, how many genes read zero
};

export type GeneRow = {
  at: number; // position in the gene table
  symbol: string;
  id: string;
  location: string;
  values: number[]; // per sample
  below: number[]; // per sample, the share of genes less active (0..1)
};

const GROUP: Record<string, SampleGroup> = { T0: 'surgery', T1: 'biopsy', T2: 'latest' };

export function indexGenes(raw: Genomics): GeneIndex {
  const samples = raw.samples.map((s) => ({
    id: s.id,
    letter: s.id.split('-').at(-1) ?? s.id,
    group: GROUP[s.timepoint] ?? 'biopsy',
    lowTumor: /lower tumor fraction/i.test(s.method_note),
    note: s.method_note,
  }));
  const values = raw.samples.map((s) => Float32Array.from(raw.expression[s.id]));
  const sorted = values.map((v) => Float32Array.from(v).sort());
  return {
    count: raw.genes.ensembl_id.length,
    unit: raw.expression_unit,
    samples,
    symbols: raw.genes.gene,
    ids: raw.genes.ensembl_id.map((id) => id.split('.')[0]),
    locations: raw.genes.location,
    values,
    sorted,
    notFound: values.map((v) => v.reduce((n, x) => (x === 0 ? n + 1 : n), 0)),
  };
}

/** How many values in an ascending array are less than x. */
export function countBelow(sorted: ArrayLike<number>, x: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function geneRow(index: GeneIndex, at: number): GeneRow {
  const values = index.values.map((v) => v[at]);
  return {
    at,
    symbol: index.symbols[at],
    id: index.ids[at],
    location: index.locations[at],
    values,
    below: values.map((x, s) => countBelow(index.sorted[s], x) / index.count),
  };
}

export function findEnsembl(index: GeneIndex, stableId: string): number {
  return index.ids.indexOf(stableId);
}

type GeneMatch = { at: number; symbol: string; id: string; location: string };

/** Genes whose symbol starts with the query (exact matches first), or the one with that Ensembl ID. */
export function searchGenes(index: GeneIndex, query: string, limit = 6): GeneMatch[] {
  const q = query.trim().toUpperCase();
  if (q.length < 2) return [];
  const exact: number[] = [];
  const starts: number[] = [];
  for (let i = 0; i < index.count && exact.length + starts.length < 400; i++) {
    const symbol = index.symbols[i].toUpperCase();
    if (symbol === q || index.ids[i] === q) exact.push(i);
    else if (symbol.startsWith(q)) starts.push(i);
  }
  starts.sort((a, b) => index.symbols[a].length - index.symbols[b].length || index.symbols[a].localeCompare(index.symbols[b]));
  return [...exact, ...starts].slice(0, limit).map((at) => ({
    at,
    symbol: index.symbols[at],
    id: index.ids[at],
    location: index.locations[at],
  }));
}

/** A dot's radius for a share of genes less active: the top 0.5% get the largest dot, the top 20% and below the
    smallest, on a log scale so the top few percent, where every target sits, stay distinguishable. */
export function dotRadius(below: number, { min = 2.5, max = 10 } = {}): number {
  const top = Math.max(0.0001, 1 - below);
  const t = (Math.log10(top) - Math.log10(0.005)) / (Math.log10(0.2) - Math.log10(0.005));
  return max - (max - min) * Math.min(1, Math.max(0, t));
}

/** "93%" for 0.934; never rounds a gene up to 100% unless nothing is more active. */
export function percentBelow(below: number): string {
  const p = Math.floor(below * 100);
  return `${p}%`;
}
