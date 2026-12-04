/* The scan-report request's rules, as plain functions of case.json's request.rules, so they can be tested without a
   browser: which files are accepted, what each path needs, and what a sent response records.

   Two paths: upload the report, or ask Serova to get it (help). The draft keeps the text of both, so switching paths
   loses nothing, but only the chosen path is checked and sent. */
import type { HelpRules, IsoDay, RequestRules, UploadRules } from '../data/types';
import { clockTime } from '../lib/dates';
import { count, fileSize, listOr } from '../lib/format';
import type { ReportFacts } from '../lib/pdf';

export type Path = 'upload' | 'help';
export type FileMeta = { name: string; size: number; type: string };

export type UploadDraft = { note: string; withQuestions: boolean };
export type HelpDraft = { organization: string; contact: string; note: string; withQuestions: boolean };
export type Draft = { path: Path | null; upload: UploadDraft; help: HelpDraft };

export const EMPTY_DRAFT: Draft = {
  path: null,
  upload: { note: '', withQuestions: true },
  help: { organization: '', contact: '', note: '', withQuestions: true },
};

/** ".pdf" for "Scan Report.PDF": extensions are compared without case. */
export function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot).toLowerCase() : '';
}

/** "PDF, JPG or PNG", from the accepted extensions. */
export function acceptedKinds(rules: UploadRules): string {
  const kinds = rules.accepted_extensions.map((e) => (e === '.jpeg' ? 'JPG' : e.slice(1).toUpperCase()));
  return listOr([...new Set(kinds)]);
}

/** What's wrong with a file for the upload path, in words for the patient, or null if it can be sent. */
export function fileProblem(file: FileMeta, rules: UploadRules): string | null {
  const extension = extensionOf(file.name);
  if (!rules.accepted_extensions.includes(extension)) {
    const kind = extension ? `${extension.slice(1).toUpperCase()} files` : 'Files without a type';
    return `${kind} can’t be sent. Use a ${acceptedKinds(rules)}.`;
  }
  if (file.size === 0) return 'This file is empty. Choose the report again.';
  if (file.size > rules.max_file_bytes) return `This file is ${fileSize(file.size)}. The limit is ${fileSize(rules.max_file_bytes)}.`;
  return null;
}

/** A drop or a picker can hand over several files; the request takes one. */
export function filesProblem(files: FileMeta[], rules: UploadRules): string | null {
  if (files.length > rules.max_files) return rules.max_files === 1 ? 'Add one file at a time.' : `Add up to ${rules.max_files} files.`;
  return files[0] ? fileProblem(files[0], rules) : null;
}

export type Field = 'path' | 'file' | 'organization' | 'contact' | 'note';
export type Problems = Partial<Record<Field, string>>;

const noteProblem = (note: string, rules: UploadRules | HelpRules) =>
  note.length > rules.max_note_characters ? `Keep the note to ${count(rules.max_note_characters)} characters.` : undefined;

/** Everything that stops the chosen path being sent. Empty means it's ready. */
export function problems(draft: Draft, file: FileMeta | null, rules: RequestRules): Problems {
  const found: Problems = {};
  if (draft.path === null) found.path = 'Choose how to send it.';
  if (draft.path === 'upload') {
    found.file = file ? (fileProblem(file, rules.upload) ?? undefined) : 'Add the report to send it.';
    found.note = noteProblem(draft.upload.note, rules.upload);
  }
  if (draft.path === 'help') {
    if (!draft.help.organization.trim()) found.organization = 'Say who holds the report.';
    if (!draft.help.contact.trim()) found.contact = 'Add a phone number or email for them.';
    found.note = noteProblem(draft.help.note, rules.help);
  }
  return Object.fromEntries(Object.entries(found).filter(([, message]) => message)) as Problems;
}

export const isReady = (found: Problems) => Object.keys(found).length === 0;

/** Whether a response has been started: a path chosen, anything typed, or a file added. */
export function draftStarted(draft: Draft, file: FileMeta | null): boolean {
  const typed = [draft.upload.note, draft.help.organization, draft.help.contact, draft.help.note].some((text) => text.trim() !== '');
  return draft.path !== null || typed || file !== null;
}

/** What was sent, kept after a reload. File details are enough after sending; the bytes aren't kept. */
export type Submission = {
  path: Path;
  status: UploadRules['submitted_status'] | HelpRules['submitted_status'];
  sentOn: IsoDay; // the record's today
  sentAt: string; // the time on the patient's clock, "10:42"
  file?: FileMeta;
  organization?: string;
  contact?: string;
  note: string;
  questions: string[];
  nextStep: string;
};

/** What a sent request is waiting on, in the words Today, Scans and the receipt all use. */
export const statusLabel = (status: Submission['status']) => (status === 'awaiting_review' ? 'Awaiting review' : 'Help requested');

export function buildSubmission(input: {
  draft: Draft;
  file: FileMeta | null;
  questions: string[];
  rules: RequestRules;
  today: IsoDay;
  now: Date;
}): Submission {
  const { draft, file, questions, rules, today, now } = input;
  if (!isReady(problems(draft, file, rules)) || draft.path === null) throw new Error('The draft is not ready to send');
  const sent = { sentOn: today, sentAt: clockTime(now) };
  if (draft.path === 'upload') {
    return {
      path: 'upload',
      status: rules.upload.submitted_status,
      ...sent,
      file: file ?? undefined,
      note: draft.upload.note.trim(),
      questions: draft.upload.withQuestions ? questions : [],
      nextStep: rules.upload.next_step,
    };
  }
  return {
    path: 'help',
    status: rules.help.submitted_status,
    ...sent,
    organization: draft.help.organization.trim(),
    contact: draft.help.contact.trim(),
    note: draft.help.note.trim(),
    questions: draft.help.withQuestions ? questions : [],
    nextStep: rules.help.next_step,
  };
}

/** What the report check found. It only compares the report's own header (patient, scan, date) with the request. */
export type ReportCheck =
  | { kind: 'match'; facts: ReportFacts }
  | { kind: 'other-scan'; facts: ReportFacts; date: IsoDay }
  | { kind: 'other-patient'; facts: ReportFacts }
  | { kind: 'unread'; reason: 'image' | 'no-text' };

export function checkReport(facts: ReportFacts | null, wanted: { scanDate: IsoDay; patientId: string }): ReportCheck {
  if (!facts) return { kind: 'unread', reason: 'image' };
  if (facts.patientId && facts.patientId !== wanted.patientId) return { kind: 'other-patient', facts };
  if (facts.scanDate && facts.scanDate !== wanted.scanDate) return { kind: 'other-scan', facts, date: facts.scanDate };
  if (facts.scanDate === wanted.scanDate) return { kind: 'match', facts };
  return { kind: 'unread', reason: 'no-text' };
}
