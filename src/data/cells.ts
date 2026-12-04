/* The cell atlas, folded for reading: 20 supplied cell types gathered into five families a patient can hold in mind,
   counts by family, type and sample, and typed arrays the canvas can draw from quickly. The map's coordinates (UMAP)
   place cells with similar RNA activity near each other; they are not positions in the tumor. */
import type { Atlas } from './types';

export type Family = {
  name: string;
  short: string;
  /** The colour's name, for sentences like "in green". */
  colour: string;
  types: string[];
  /** Where the family's label sits on the map, in UMAP units. */
  label?: [number, number];
};

export const FAMILIES: Family[] = [
  {
    name: 'T and NK cells',
    short: 'T and NK cells',
    colour: 'green',
    types: ['CD8+ Cytotoxic T cells', 'CD4+ Helper T cells', 'Exhausted/Dysfunctional T cells', 'Regulatory T cells (Tregs)', 'NK / Gamma-delta T cells'],
    label: [-6.2, 12.6],
  },
  {
    name: 'Macrophages and monocytes',
    short: 'Macrophages',
    colour: 'pale green',
    types: ['M2-like Macrophages (TAMs)', 'Classical Monocytes / Inflammatory Macrophages', 'Antigen-presenting Macrophages'],
    label: [4.2, 12.4],
  },
  {
    name: 'Other immune cells',
    short: 'Other immune',
    colour: 'blue',
    types: ['Plasma cells', 'Neutrophils', 'Proliferating cells (immune)'],
  },
  {
    name: 'Tumor-like cells',
    short: 'Tumor-like',
    colour: 'ochre',
    types: [
      'Tumor / Cancer-associated Fibroblasts',
      'Tumor / Osteoblast progenitors',
      'Tumor / Proliferating mesenchymal',
      'Tumor / Osteoblastic',
      'Tumor / Mesenchymal-myeloid transitional cells',
    ],
    label: [11.4, 16.6],
  },
  {
    name: 'Supporting tissue',
    short: 'Supporting tissue',
    colour: 'lilac',
    types: ['Endothelial cells', 'Myofibroblastic CAFs', 'Osteoclasts', 'Proliferating cells (mixed)'],
    label: [13.3, 1.2],
  },
];

/** Two more labels for small islands that belong to "Other immune cells". */
export const ISLAND_LABELS: { family: number; text: string; at: [number, number] }[] = [
  { family: 2, text: 'Plasma cells', at: [-13.9, 9.4] },
  { family: 2, text: 'Neutrophils', at: [4.2, 1.6] },
];

export type CellSample = { id: string; letter: string; enriched: boolean };

export type CellIndex = {
  n: number;
  x: Float32Array;
  y: Float32Array;
  type: Uint8Array;
  family: Uint8Array;
  sample: Uint8Array;
  types: string[];
  familyOfType: number[];
  samples: CellSample[];
  bounds: { x0: number; x1: number; y0: number; y1: number };
};

export function indexCells(raw: Atlas): CellIndex {
  const familyOfType = raw.celltypes.map((name) => FAMILIES.findIndex((f) => f.types.includes(name)));
  const missing = raw.celltypes.filter((_, i) => familyOfType[i] < 0);
  if (missing.length) throw new Error(`Cell types without a family: ${missing.join(', ')}`);

  const n = raw.cells.length;
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  const type = new Uint8Array(n);
  const family = new Uint8Array(n);
  const sample = new Uint8Array(n);
  const bounds = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  raw.cells.forEach(([cx, cy, t, s], i) => {
    x[i] = cx;
    y[i] = cy;
    type[i] = t;
    family[i] = familyOfType[t];
    sample[i] = s;
    bounds.x0 = Math.min(bounds.x0, cx);
    bounds.x1 = Math.max(bounds.x1, cx);
    bounds.y0 = Math.min(bounds.y0, cy);
    bounds.y1 = Math.max(bounds.y1, cy);
  });
  return {
    n,
    x,
    y,
    type,
    family,
    sample,
    types: raw.celltypes,
    familyOfType,
    samples: raw.samples.map((s) => ({ id: s.id, letter: s.id.split('-').at(-1) ?? s.id, enriched: s.enriched_fraction })),
    bounds,
  };
}

/** Counts by family, by type and by sample, for the cells of one sample or of all of them. */
export function cellCounts(index: CellIndex, sample: number | null) {
  const byFamily = FAMILIES.map(() => 0);
  const byType = index.types.map(() => 0);
  const bySample = index.samples.map(() => 0);
  let total = 0;
  for (let i = 0; i < index.n; i++) {
    bySample[index.sample[i]]++;
    if (sample != null && index.sample[i] !== sample) continue;
    byFamily[index.family[i]]++;
    byType[index.type[i]]++;
    total++;
  }
  return { byFamily, byType, bySample, total };
}

/** A short label for a supplied type: "Tumor / Osteoblastic" reads as "Osteoblastic", the family says the rest. */
export const typeLabel = (name: string) => name.replace(/^Tumor \/ /, '');
