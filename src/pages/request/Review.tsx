import { useEffect, useState } from 'react';
import { Arrow } from '../../components/Icon';
import { Mark } from '../../components/Logo';
import { PageHead, Section } from '../../components/Section';
import { useCase } from '../../data/CaseContext';
import { clinicalContact, shortName } from '../../data/case';
import { dayMonth } from '../../lib/dates';
import { fileSize, plural } from '../../lib/format';
import { navigate } from '../../lib/route';
import { SENDING_MS, focusField, submitRequest, usePortal } from '../../state/portal';
import { isReady, problems } from '../../state/request';
import { RequestCrumb, Saved } from './parts';

/* Check before you send: everything that will go, each with a way back to change it, and what happens once it's sent,
   said before the button. Nothing is sent until the send button is pressed. If the draft isn't ready (say the file
   wasn't kept after a reload), it goes back to the form. */
export function Review() {
  const data = useCase();
  const draft = usePortal((s) => s.draft);
  const attachment = usePortal((s) => s.attachment);
  const restoring = usePortal((s) => s.restoring);
  const questions = usePortal((s) => s.questions);
  const [sending, setSending] = useState(false);
  const rules = data.request.rules;
  const ready = isReady(problems(draft, attachment?.meta ?? null, rules));
  const lead = clinicalContact(data);

  useEffect(() => {
    if (!restoring && !ready && !sending) navigate('request');
  }, [restoring, ready, sending]);

  if (!ready) return <PageHead crumb={<RequestCrumb />} title="Check before you send" />;

  const upload = draft.path === 'upload';
  const path = upload ? draft.upload : draft.help;
  const review = dayMonth(data.request.review_date);
  const rows: { label: string; value: string; detail?: string; field: string }[] = upload
    ? [
        { label: 'How', value: 'Upload the report', field: 'path-upload' },
        { label: 'Report', value: attachment!.meta.name, detail: fileSize(attachment!.meta.size), field: 'report-file' },
      ]
    : [
        { label: 'How', value: 'Ask us to get it', field: 'path-help' },
        { label: 'Who holds it', value: draft.help.organization.trim(), field: 'help-organization' },
        { label: 'Their contact', value: draft.help.contact.trim(), field: 'help-contact' },
      ];
  rows.push({ label: 'Note', value: path.note.trim() || 'No note', field: 'request-note' });
  if (questions.length > 0) {
    rows.push({
      label: 'Questions',
      value: path.withQuestions ? `${plural(questions.length, 'question')} for ${review}` : 'Not sending your questions',
      detail: path.withQuestions ? questions.map((q) => q.text).join(' · ') : undefined,
      field: 'request-note',
    });
  }

  // a short "Sending", so pressing the button visibly does something; pressing again meanwhile does nothing
  const send = () => {
    if (sending) return;
    setSending(true);
    setTimeout(() => {
      try {
        submitRequest(data);
      } finally {
        navigate('request');
      }
    }, SENDING_MS);
  };

  return (
    <>
      <PageHead crumb={<RequestCrumb />} title="Check before you send" />
      <Section
        id="request"
        aside={
          <div className="aside-block">
            <h3 className="aside-title">Goes to</h3>
            <p className="aside-quote">{upload ? lead.name : 'The Serova team'}</p>
            {upload && <p className="aside-text">{lead.role}</p>}
          </div>
        }
      >
        <dl className="review">
          {rows.map((row) => (
            <div key={row.label} className="review-row">
              <dt>{row.label}</dt>
              <dd>
                <span className="review-value">{row.value}</span>
                {row.detail && <span className="review-detail">{row.detail}</span>}
              </dd>
              <a className="link" href="#/request" onClick={() => focusField(row.field)}>
                Change<span className="sr-only"> {row.label.toLowerCase()}</span>
              </a>
            </div>
          ))}
        </dl>
        <div className="send-next">
          <p className="caption">After you send it</p>
          <p>{upload ? rules.upload.next_step : rules.help.next_step}</p>
        </div>
        <div className="form-foot">
          <Saved />
          <button type="button" className="btn go" onClick={send} disabled={sending} aria-busy={sending || undefined}>
            {sending ? (
              <>
                <Mark size={14} className="reading-mark" />
                Sending
              </>
            ) : (
              <>
                {upload ? `Send to ${shortName(lead.name)}` : 'Send to the Serova team'}
                <Arrow />
              </>
            )}
          </button>
        </div>
      </Section>
    </>
  );
}
