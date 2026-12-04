import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Arrow, Ask, FileGlyph, Upload } from '../../components/Icon';
import { PageHead, Section } from '../../components/Section';
import { useCase } from '../../data/CaseContext';
import { oncologist } from '../../data/case';
import { dayMonth, relativeDay, weekdayDate } from '../../lib/dates';
import { count, fileSize, plural } from '../../lib/format';
import { navigate } from '../../lib/route';
import { attachFile, choosePath, editHelp, editUpload, removeFile, takeFocus, usePortal } from '../../state/portal';
import { acceptedKinds, filesProblem, isReady, problems, type Field, type FileMeta, type Problems } from '../../state/request';
import { ReportCheck } from './ReportCheck';
import { DiscardDraft, RequestCrumb, Saved } from './parts';

/* Writing the response. The top says why the report is asked for, who asked, and by when, in the request's own words.
   Then choose a path (upload the report, or ask Serova to get it), fill it in, and check it on the next page before
   anything is sent. Everything typed is kept as a draft as it's typed; the text of both paths is kept when switching,
   and only the chosen one is sent. Problems show once "Check and send" is pressed, then update as they're fixed. The
   draft can be thrown away, after a confirmation. */
const FIELD_IDS: Record<Field, string> = {
  path: 'path-upload',
  file: 'report-file',
  organization: 'help-organization',
  contact: 'help-contact',
  note: 'request-note',
};

export function Compose() {
  const data = useCase();
  const draft = usePortal((s) => s.draft);
  const attachment = usePortal((s) => s.attachment);
  const [checked, setChecked] = useState(false);
  const request = data.request;
  const found: Problems = checked ? problems(draft, attachment?.meta ?? null, request.rules) : {};

  useEffect(() => {
    const id = takeFocus();
    if (id) requestAnimationFrame(() => document.getElementById(id)?.focus());
  }, []);

  const proceed = () => {
    const now = problems(draft, attachment?.meta ?? null, request.rules);
    if (isReady(now)) {
      navigate('request', { step: 'review' });
      return;
    }
    setChecked(true);
    const first = (Object.keys(FIELD_IDS) as Field[]).find((field) => now[field]);
    if (first) document.getElementById(FIELD_IDS[first])?.focus();
  };

  return (
    <>
      <PageHead
        crumb={<RequestCrumb />}
        title={request.title}
        lead={request.reason}
        meta={
          <>
            <span>
              Asked by {request.requested_by}, {weekdayDate(request.requested_on)}
            </span>
            <span>
              Due {weekdayDate(request.requested_by_date)}, {relativeDay(data.as_of, request.requested_by_date)}
            </span>
            <span>Case review {weekdayDate(request.review_date)}</span>
          </>
        }
      />
      <Section id="request" aside={draft.path === 'upload' ? <ReportCheck /> : null}>
        <p className="instructions">{request.instructions}</p>
        <fieldset className="paths">
          <legend className="sr-only">How to send it</legend>
          <label className="path">
            <input id="path-upload" type="radio" name="path" checked={draft.path === 'upload'} onChange={() => choosePath('upload')} />
            <span className="path-text">
              <span className="path-name">Upload the report</span>
              <span className="path-detail">A PDF, or a photo of it</span>
            </span>
            <Upload />
          </label>
          <label className="path">
            <input id="path-help" type="radio" name="path" checked={draft.path === 'help'} onChange={() => choosePath('help')} />
            <span className="path-text">
              <span className="path-name">Ask us to get it</span>
              <span className="path-detail">Tell us who has it, and we’ll follow up</span>
            </span>
            <Ask />
          </label>
        </fieldset>
        {found.path && <p className="problem">{found.path}</p>}

        {draft.path === 'upload' && <UploadPath found={found} />}
        {draft.path === 'help' && <HelpPath found={found} />}

        {draft.path && (
          <div className="form-foot">
            <div className="foot-status">
              <Saved />
              <DiscardDraft />
            </div>
            <button type="button" className="btn go" onClick={proceed}>
              Check and send
              <Arrow />
            </button>
          </div>
        )}
      </Section>
    </>
  );
}

function UploadPath({ found }: { found: Problems }) {
  const data = useCase();
  const rules = data.request.rules.upload;
  const draft = usePortal((s) => s.draft.upload);
  const attachment = usePortal((s) => s.attachment);
  const lostFile = usePortal((s) => s.lostFile);
  const restoring = usePortal((s) => s.restoring);
  const [refused, setRefused] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const take = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = [...files];
    const problem = filesProblem(list.map((f) => ({ name: f.name, size: f.size, type: f.type })), rules);
    setRefused(problem);
    if (!problem) void attachFile(list[0]);
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    take(event.dataTransfer.files);
  };
  const fileMessage = refused ?? found.file;

  return (
    <div className="path-body upload">
      <input
        ref={input}
        id="report-file"
        type="file"
        className="file-input"
        accept={rules.accepted_extensions.join(',')}
        aria-describedby={fileMessage ? 'file-problem' : 'file-kinds'}
        onChange={(event) => {
          take(event.target.files);
          event.target.value = '';
        }}
      />
      {attachment ? (
        <FileRow file={attachment.meta} onReplace={() => input.current?.click()} />
      ) : restoring ? (
        <div className="file-row skeleton" aria-label="Looking for your file" />
      ) : (
        <label
          htmlFor="report-file"
          className="drop"
          data-dragging={dragging || undefined}
          data-invalid={fileMessage ? true : undefined}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <Upload size={18} />
          <span>
            Drop the report here, or <span className="link">choose a file</span>
          </span>
          <span id="file-kinds" className="drop-kinds">
            {acceptedKinds(rules)}, up to {fileSize(rules.max_file_bytes)}
          </span>
        </label>
      )}
      {lostFile && !restoring && !attachment && (
        <p className="notice" role="status">
          Your file, {lostFile.name}, wasn't kept when the page reloaded. Choose it again.
        </p>
      )}
      {fileMessage && (
        <p className="problem" id="file-problem" role="alert">
          {fileMessage}
        </p>
      )}

      <NoteField value={draft.note} max={rules.max_note_characters} problem={found.note} onChange={(note) => editUpload({ note })} />
      <QuestionsField checked={draft.withQuestions} onChange={(withQuestions) => editUpload({ withQuestions })} />
    </div>
  );
}

function FileRow({ file, onReplace }: { file: FileMeta; onReplace: () => void }) {
  const kind = file.name.split('.').pop()?.toUpperCase().replace('JPEG', 'JPG') ?? '';
  return (
    <div className="file-row">
      <FileGlyph name={file.name} />
      <div className="file-text">
        <p className="file-name">{file.name}</p>
        <p className="file-meta">
          {kind} · {fileSize(file.size)}
        </p>
      </div>
      <div className="file-actions">
        <button type="button" className="btn sm" onClick={onReplace}>
          Replace
        </button>
        <button type="button" className="btn sm" onClick={removeFile}>
          Remove
        </button>
      </div>
    </div>
  );
}

function HelpPath({ found }: { found: Problems }) {
  const data = useCase();
  const rules = data.request.rules.help;
  const draft = usePortal((s) => s.draft.help);
  const suggestion = oncologist(data)?.organization;

  return (
    <div className="path-body help">
      <div className="field-group">
        <label className="label" htmlFor="help-organization">
          Who holds the report
        </label>
        <input
          id="help-organization"
          className="field"
          value={draft.organization}
          autoComplete="organization"
          placeholder="A hospital, clinic or clinician"
          aria-invalid={found.organization ? true : undefined}
          aria-describedby={found.organization ? 'organization-problem' : undefined}
          onChange={(event) => editHelp({ organization: event.target.value })}
        />
        {suggestion && draft.organization.trim() !== suggestion && (
          <button type="button" className="suggest" onClick={() => editHelp({ organization: suggestion })}>
            {suggestion}
            <span className="suggest-why">your treating team</span>
          </button>
        )}
        {found.organization && (
          <p className="problem" id="organization-problem">
            {found.organization}
          </p>
        )}
      </div>
      <div className="field-group">
        <label className="label" htmlFor="help-contact">
          Their phone number or email
        </label>
        <input
          id="help-contact"
          className="field"
          value={draft.contact}
          autoComplete="off"
          inputMode="email"
          aria-invalid={found.contact ? true : undefined}
          aria-describedby={found.contact ? 'contact-problem' : undefined}
          onChange={(event) => editHelp({ contact: event.target.value })}
        />
        {found.contact && (
          <p className="problem" id="contact-problem">
            {found.contact}
          </p>
        )}
      </div>
      <NoteField value={draft.note} max={rules.max_note_characters} problem={found.note} onChange={(note) => editHelp({ note })} />
      <QuestionsField checked={draft.withQuestions} onChange={(withQuestions) => editHelp({ withQuestions })} />
    </div>
  );
}

function NoteField({ value, max, problem, onChange }: { value: string; max: number; problem?: string; onChange: (note: string) => void }) {
  const near = value.length > max * 0.8;
  return (
    <div className="field-group">
      <label className="label" htmlFor="request-note">
        Note for the Serova team <span className="label-quiet">optional</span>
      </label>
      <textarea
        id="request-note"
        className="field area"
        value={value}
        rows={3}
        maxLength={max}
        aria-invalid={problem ? true : undefined}
        aria-describedby={near ? 'note-count' : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {near && (
        <p className="counter" id="note-count">
          {count(value.length)} of {count(max)} characters
        </p>
      )}
      {problem && <p className="problem">{problem}</p>}
    </div>
  );
}

function QuestionsField({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) {
  const data = useCase();
  const questions = usePortal((s) => s.questions);
  if (questions.length === 0) return null;
  return (
    <label className="check-row">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>
        <span className="check-label">
          Send my {plural(questions.length, 'question')} for {dayMonth(data.request.review_date)}
        </span>
        <span className="check-detail">{questions.map((q) => q.text).join(' · ')}</span>
      </span>
    </label>
  );
}

