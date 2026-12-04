import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answer, suggestions, topicOf } from '../src/assistant/answer';
import type { CaseData } from '../src/data/types';

const data = JSON.parse(readFileSync(new URL('../src/data/case.json', import.meta.url), 'utf8')) as CaseData;
const ask = (question: string, from: Parameters<typeof answer>[2]['from'] = 'today') => answer(question, data, { from, submission: null });
const plain = (text: string) => text.replace(/ /g, ' ');

describe('which topic a question is about', () => {
  it.each([
    ['Is 126 worse than before?', 'blood'],
    ['What does ppm mean?', 'ppm'],
    ['Why did NF1 go down?', 'immune'],
    ['How active is TP53 in my samples?', 'gene'],
    ['Show me my T cells', 'cells'],
    ['Show me the tumor-like cells', 'cells'],
    ['Is the tumor shrinking?', 'outlook'],
    ['Can you get the report from the hospital?', 'get-report'],
    ['What happens after I send it?', 'after-send'],
    ['How do I upload my report?', 'send-report'],
    ['When is my next dose?', 'dose'],
    ['What happens at the case review?', 'review'],
    ['Which scan do they need?', 'scans'],
    ['Is the vaccine working?', 'outlook'],
    ['What is the weather like?', 'other'],
  ])('%s → %s', (question, topic) => {
    expect(topicOf(question, data).topic).toBe(topic);
  });
});

describe('answers', () => {
  it('tells the blood result from the record, defers to the care team, and offers to add the question', () => {
    const reply = ask('Is 126 worse than before?');
    expect(plain(reply.body)).toContain("126 ppm on 23 Oct is higher than September's 74, and lower than May's 680.");
    expect(plain(reply.body)).toContain('neither test alone');
    expect(reply.place).toEqual({ page: 'results', section: 'dna' });
    expect(reply.actions).toEqual([{ kind: 'add-question', question: 'Is 126 worse than before?' }]);
  });

  it("tells one target's story from its numbers, noting a test that wasn't done", () => {
    expect(plain(ask('Why did NF1 go down?').body)).toMatch(/^NF1 rose to 68 in August and was 19 on 23 Oct\./);
    expect(plain(ask('What about ARID1A?').body)).toContain("It wasn't measured on 18 Sep.");
    expect(plain(ask('Tell me about KMT2D').body)).toMatch(/stayed low at every test, between 0 and 2/);
  });

  it('never says how the cancer is responding', () => {
    for (const q of ['Is the vaccine working?', 'Is the tumor shrinking?', 'Am I getting better?']) {
      const reply = ask(q);
      expect(reply.topic).toBe('outlook');
      expect(reply.body).toMatch(/can't tell how the cancer is responding/);
      expect(reply.actions[0].kind).toBe('add-question');
    }
  });

  it('offers to prepare the help path with the treating hospital, for the patient to finish', () => {
    const reply = ask('Can you get the report from the hospital?');
    expect(reply.actions).toEqual([{ kind: 'prepare-help', organization: 'Black Mesa Medical Center' }]);
    expect(reply.place.page).toBe('request');
  });

  it('answers on the page it was asked from when no section fits', () => {
    expect(ask('What is the weather like?', 'scans').place).toEqual({ page: 'scans', section: 'scans' });
  });

  it('knows when the response has already been sent', () => {
    const sent = answer('Can you get the report from the hospital?', data, {
      from: 'today',
      submission: { path: 'upload', status: 'awaiting_review', sentOn: '2026-10-30', sentAt: '10:42', note: '', questions: [], nextStep: data.request.rules.upload.next_step },
    });
    expect(plain(sent.body)).toMatch(/^You sent your report on 30 Oct\./);
    expect(sent.actions).toEqual([]);
  });

  it('suggests questions that fit the page', () => {
    expect(suggestions('results', data, false)).toEqual(['Is 126 worse than before?', 'Why did NF1 go down?', 'What does ppm mean?']);
    expect(suggestions('today', data, true)).toContain('What happens now?');
  });
});
