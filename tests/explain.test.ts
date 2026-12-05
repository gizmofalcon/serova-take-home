import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SECTION_NAMES, explain, labelOf, sectionSummary } from '../src/assistant/explain';
import type { SectionId } from '../src/assistant/answer';
import type { CaseData } from '../src/data/types';
import type { Submission } from '../src/state/request';

const data = JSON.parse(readFileSync(new URL('../src/data/case.json', import.meta.url), 'utf8')) as CaseData;
const ctx = { from: 'today' as const, submission: null };
const about = (ref: string) => explain(ref, data, ctx).body;

describe('what Sage says about a thing on the page', () => {
  it('names things the way the page does', () => {
    expect(labelOf('blood:2026-10-23', data)).toBe('Tumor DNA on 23 Oct');
    expect(labelOf('target:NF1', data)).toBe('NF1, target 5');
    expect(labelOf('dose:D7', data)).toBe('Dose 7, 6 Nov');
  });

  it('tells a blood result with its doses and the one before it', () => {
    const body = about('blood:2026-10-23');
    expect(body).toContain('126 ppm');
    expect(body).toContain('after 6 doses');
    expect(body).toContain('74 ppm');
    // the two results too low to measure fall between 24 Jul and 18 Sep, so 18 Sep's story mentions them
    expect(about('blood:2026-09-18')).toContain('160 ppm, on 24 Jul, and it was too low to measure on 21 Aug and 4 Sep');
  });

  it('keeps a result below the limit apart from a measured zero', () => {
    expect(about('blood:2026-08-21')).toMatch(/too low to measure\. That isn’t the same as none/);
  });

  it('says a planned dose is still to be confirmed, and counts from the record’s today', () => {
    expect(about('dose:D7')).toMatch(/in 7 days\. Your treating team will confirm it/);
    expect(about('dose:D6')).toMatch(/your latest dose/);
  });

  it('follows the request: what is asked, then what was sent', () => {
    const sent: Submission = { path: 'upload', status: 'awaiting_review', sentOn: data.as_of, sentAt: '10:00', note: '', questions: [], nextStep: data.request.rules.upload.next_step };
    expect(sectionSummary('needs', data, null)).toMatch(/^One thing is asked of you/);
    expect(sectionSummary('needs', data, sent)).toMatch(/^Nothing more is needed from you/);
    expect(explain('step:report', data, { ...ctx, submission: sent }).body).toMatch(/Awaiting review/);
  });

  it('never judges a result, whatever it is asked about', () => {
    const refs = [
      ...data.blood_monitoring.results.map((r) => `blood:${r.date}`),
      ...data.immune_response.targets.map((t) => `target:${t.gene}`),
      ...data.doses.map((d) => `dose:${d.id}`),
      ...data.milestones.map((m) => `milestone:${m.id}`),
      ...(Object.keys(SECTION_NAMES) as SectionId[]).map((id) => `section:${id}`),
      'chart:blood', 'chart:immune', 'chart:journey', 'step:report', 'step:review', 'note:kleiner', 'fact:status',
    ];
    for (const ref of refs) expect(about(ref), ref).not.toMatch(/\b(good|bad|better|worse|improv\w*|worsen\w*|great|concern\w*)\b|—/i);
  });
});
