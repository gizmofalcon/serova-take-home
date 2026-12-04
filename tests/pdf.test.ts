import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeAscii85, readPdfLines, reportFacts, textOf } from '../src/lib/pdf';

const sample = (name: string) => new Uint8Array(readFileSync(new URL(`../public/samples/${name}`, import.meta.url)));

describe('reading the sample reports', () => {
  it('finds the patient, the scan and the place in the October report', async () => {
    const facts = reportFacts(await readPdfLines(sample('scan-report.pdf')));
    expect(facts).toMatchObject({
      title: 'Fictional scan report',
      place: 'Black Mesa Medical Center',
      patientName: 'Gordon Freeman',
      patientId: 'DEMO-1042',
      scanType: 'CT',
      scanDate: '2026-10-27',
    });
  });

  it('reads the earlier report as the August scan', async () => {
    const facts = reportFacts(await readPdfLines(sample('earlier-report.pdf')));
    expect(facts.scanDate).toBe('2026-08-18');
    expect(facts.patientId).toBe('DEMO-1042');
  });

  it('finds nothing in a file that is not a PDF', async () => {
    expect(await readPdfLines(sample('unsupported.txt'))).toEqual([]);
  });
});

describe('the pieces', () => {
  it('decodes ASCII85, including the z shorthand and a short last group', () => {
    expect(new TextDecoder().decode(decodeAscii85('<~87cURD]i,"Ebo80~>'))).toBe('Hello World!');
    expect([...decodeAscii85('z~>')]).toEqual([0, 0, 0, 0]);
  });

  it('reads Tj and TJ text, with escapes', () => {
    expect(textOf('BT (Patient: A \\(B-1\\)) Tj ET')).toEqual(['Patient: A (B-1)']);
    expect(textOf('[(Scan) -300 (report)] TJ')).toEqual(['Scan report']);
  });
});
