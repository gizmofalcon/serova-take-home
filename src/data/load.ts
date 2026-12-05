/* The take-home's data. The case (src/data/case.json, a few kilobytes) is part of the app, so the first frame draws
   the real page with nothing to wait for. The gene table (6 MB) and the cell atlas (1 MB) are fetched from
   public/data: in the background once the first page has drawn, and right away if the profile page opens first.
   Each loader returns the same promise every time, which is what React's use() needs, and forgets a failed one so
   a retry can work. */
import { curly } from '../lib/format';
import caseFile from './case.json';
import { indexCells, type CellIndex } from './cells';
import { indexGenes, type GeneIndex } from './genes';
import type { Atlas, CaseData, Genomics } from './types';

/** The supplied wording, word for word, with typewriter apostrophes set as the page's own (team's to team’s). */
function typeset<T>(value: T): T {
  if (typeof value === 'string') return curly(value) as T;
  if (Array.isArray(value)) return value.map(typeset) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, typeset(v)])) as T;
  return value;
}

export const CASE = typeset(caseFile as CaseData);

async function getJson<T>(file: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`);
  if (!response.ok) throw new Error(`Couldn't load ${file} (${response.status})`);
  return response.json() as Promise<T>;
}

function once<T>(load: () => Promise<T>): () => Promise<T> {
  let promise: Promise<T> | null = null;
  return () => {
    promise ??= load().catch((error: unknown) => {
      promise = null;
      throw error;
    });
    return promise;
  };
}

let genesReady: GeneIndex | null = null;
let cellsReady: CellIndex | null = null;

export const loadGenes = once((): Promise<GeneIndex> => getJson<Genomics>('genomics.json').then((raw) => (genesReady = indexGenes(raw))));
export const loadCells = once((): Promise<CellIndex> => getJson<Atlas>('atlas.json').then((raw) => (cellsReady = indexCells(raw))));

/** The gene table and cell atlas if they've loaded, for things that can't wait for them (Sage's explanations). */
export const peekGenes = () => genesReady;
export const peekCells = () => cellsReady;

/** Starts loading the profile's data while the browser is idle, so the profile page is ready when it's opened. */
export function preloadProfile() {
  const start = () => {
    void loadGenes().catch(() => undefined);
    void loadCells().catch(() => undefined);
  };
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 3000 });
  else setTimeout(start, 1500);
}
