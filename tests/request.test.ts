import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CaseData } from '../src/data/types';
import { EMPTY_DRAFT, acceptedKinds, buildSubmission, checkReport, draftStarted, fileProblem, filesProblem, isReady, problems, statusLabel, type Draft } from '../src/state/request';

const data = JSON.parse(readFileSync(new URL('../src/data/case.json', import.meta.url), 'utf8')) as CaseData;
const rules = data.request.rules;
const pdf = (size = 1953, name = 'scan-report.pdf') => ({ name, size, type: 'application/pdf' });
const draft = (change: Partial<Draft>): Draft => ({ ...EMPTY_DRAFT, ...change });

describe('files for the upload path', () => {
  it('accepts PDF, JPG and PNG whatever the case of the extension', () => {
    for (const name of ['report.pdf', 'REPORT.PDF', 'photo.jpg', 'photo.JPEG', 'scan.png']) expect(fileProblem(pdf(10, name), rules.upload)).toBeNull();
    expect(acceptedKinds(rules.upload)).toBe('PDF, JPG or PNG');
  });

  it('refuses other types, empty files and files over 10 MB', () => {
    expect(fileProblem(pdf(56, 'unsupported.txt'), rules.upload)).toMatch(/TXT files can’t be sent/);
    expect(fileProblem(pdf(10, 'no-extension'), rules.upload)).toMatch(/can’t be sent/);
    expect(fileProblem(pdf(0), rules.upload)).toMatch(/empty/);
    expect(fileProblem(pdf(10 * 1024 * 1024), rules.upload)).toBeNull();
    expect(fileProblem(pdf(10 * 1024 * 1024 + 1), rules.upload)).toMatch(/limit is 10 MB/);
  });

  it('takes one file at a time', () => {
    expect(filesProblem([pdf(), pdf()], rules.upload)).toBe('Add one file at a time.');
    expect(filesProblem([pdf()], rules.upload)).toBeNull();
  });
});

describe('what each path needs', () => {
  it('asks for a path first', () => {
    expect(problems(EMPTY_DRAFT, null, rules)).toEqual({ path: 'Choose how to send it.' });
  });

  it('upload needs a file; the note is optional but limited', () => {
    expect(problems(draft({ path: 'upload' }), null, rules).file).toBeDefined();
    expect(isReady(problems(draft({ path: 'upload' }), pdf(), rules))).toBe(true);
    const long = draft({ path: 'upload', upload: { note: 'x'.repeat(1001), withQuestions: false } });
    expect(problems(long, pdf(), rules).note).toMatch(/1,000/);
  });

  it('help needs who holds the report and a way to reach them, not just spaces', () => {
    const blank = draft({ path: 'help', help: { organization: '  ', contact: '', note: '', withQuestions: false } });
    expect(Object.keys(problems(blank, null, rules)).sort()).toEqual(['contact', 'organization']);
    const filled = draft({ path: 'help', help: { organization: 'Black Mesa Medical Center', contact: '020 7946 0000', note: '', withQuestions: false } });
    expect(isReady(problems(filled, null, rules))).toBe(true);
  });

  it("checks only the chosen path, so a half-written other path doesn't block sending", () => {
    const mixed = draft({ path: 'upload', help: { organization: 'Somewhere', contact: '', note: '', withQuestions: true } });
    expect(isReady(problems(mixed, pdf(), rules))).toBe(true);
  });
});

describe('sending', () => {
  const now = new Date(2026, 9, 30, 10, 42);

  it('records the upload path as awaiting review, with only that path in it', () => {
    const mixed = draft({
      path: 'upload',
      upload: { note: ' Images on a disc if needed. ', withQuestions: true },
      help: { organization: 'Black Mesa Medical Center', contact: 'records@example.org', note: 'help text', withQuestions: true },
    });
    const sent = buildSubmission({ draft: mixed, file: pdf(), questions: ['Is 126 worse than before?'], rules, today: data.as_of, now });
    expect(sent).toMatchObject({ path: 'upload', status: 'awaiting_review', sentOn: '2026-10-30', sentAt: '10:42', note: 'Images on a disc if needed.' });
    expect(sent.file?.name).toBe('scan-report.pdf');
    expect(sent.questions).toEqual(['Is 126 worse than before?']);
    expect(sent.organization).toBeUndefined();
    expect(sent.nextStep).toBe(rules.upload.next_step);
  });

  it('records the help path as help requested, and leaves the questions out when unticked', () => {
    const help = draft({ path: 'help', help: { organization: 'Black Mesa Medical Center', contact: 'records@example.org', note: '', withQuestions: false } });
    const sent = buildSubmission({ draft: help, file: pdf(), questions: ['A question'], rules, today: data.as_of, now });
    expect(sent).toMatchObject({ path: 'help', status: 'help_requested', organization: 'Black Mesa Medical Center', contact: 'records@example.org' });
    expect(sent.file).toBeUndefined();
    expect(sent.questions).toEqual([]);
  });

  it("won't send a draft that isn't ready", () => {
    expect(() => buildSubmission({ draft: draft({ path: 'upload' }), file: null, questions: [], rules, today: data.as_of, now })).toThrow();
  });
});

describe('the report check', () => {
  const wanted = { scanDate: '2026-10-27', patientId: 'DEMO-1042' };
  it('matches on the scan date, flags another scan or another patient, and admits what it could not read', () => {
    expect(checkReport({ lines: [], scanDate: '2026-10-27', patientId: 'DEMO-1042' }, wanted).kind).toBe('match');
    expect(checkReport({ lines: [], scanDate: '2026-08-18', patientId: 'DEMO-1042' }, wanted)).toMatchObject({ kind: 'other-scan', date: '2026-08-18' });
    expect(checkReport({ lines: [], scanDate: '2026-10-27', patientId: 'DEMO-9999' }, wanted).kind).toBe('other-patient');
    expect(checkReport({ lines: [] }, wanted)).toEqual({ kind: 'unread', reason: 'no-text' });
    expect(checkReport(null, wanted)).toEqual({ kind: 'unread', reason: 'image' });
  });
});

describe('where the response stands', () => {
  it('counts a response as started once a path is chosen, anything is typed or a file is added', () => {
    expect(draftStarted(EMPTY_DRAFT, null)).toBe(false);
    expect(draftStarted(draft({ help: { ...EMPTY_DRAFT.help, contact: '   ' } }), null)).toBe(false);
    expect(draftStarted(draft({ path: 'help' }), null)).toBe(true);
    expect(draftStarted(draft({ upload: { ...EMPTY_DRAFT.upload, note: 'From the hospital' } }), null)).toBe(true);
    expect(draftStarted(EMPTY_DRAFT, pdf())).toBe(true);
  });

  it('names what a sent request is waiting on, in the words of the brief', () => {
    expect(statusLabel(rules.upload.submitted_status)).toBe('Awaiting review');
    expect(statusLabel(rules.help.submitted_status)).toBe('Help requested');
  });
});
