import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defineTerm, type TermId } from '../src/data/terms';
import type { CaseData } from '../src/data/types';

const data = JSON.parse(readFileSync(new URL('../src/data/case.json', import.meta.url), 'utf8')) as CaseData;
const ids: TermId[] = ['ppm', 'detection-limit', 't-cells', 'target', 'rna-seq', 'sample', 'enriched'];

describe('plain definitions', () => {
  it('take their numbers from the record', () => {
    expect(defineTerm('detection-limit', data).text).toContain('50 ppm');
    expect(defineTerm('target', data).text).toContain('8');
  });

  it('stay short, and never judge a result', () => {
    for (const id of ids) {
      const { title, text } = defineTerm(id, data);
      expect(title.length).toBeGreaterThan(0);
      expect(text.split(/(?<=\.)\s/).length).toBeLessThanOrEqual(2);
      expect(text).not.toMatch(/\b(good|bad|better|worse|working)\b|—/i);
    }
  });
});
