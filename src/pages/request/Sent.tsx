import { useEffect, useRef } from 'react';
import { Arrow, Check, FileGlyph } from '../../components/Icon';
import { Section } from '../../components/Section';
import { useCase } from '../../data/CaseContext';
import { nextDose } from '../../data/case';
import { dayMonth, weekdayDate } from '../../lib/dates';
import { fileSize, plural } from '../../lib/format';
import { statusLabel, type Submission } from '../../state/request';

/* After sending: what happens next, and what was sent. The request can't be sent twice; this page is what the request
   shows until the demo is reset. */
export function Sent({ submission }: { submission: Submission }) {
  const data = useCase();
  const heading = useRef<HTMLHeadingElement>(null);
  const upload = submission.path === 'upload';

  // a screen reader lands on the thank-you, not wherever the send button was
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  const dose = nextDose(data);
  const steps = [
    { when: 'Next', what: submission.nextStep },
    { when: weekdayDate(data.request.review_date), what: 'Case review' },
    ...(dose ? [{ when: weekdayDate(dose.date), what: `Dose ${dose.number}, planned`, detail: 'Your treating team will confirm it.' }] : []),
  ];

  return (
    <>
      <header className="page-head">
        <p className="sent-mark">
          <i className="ok-dot" aria-hidden="true">
            <Check size={11} />
          </i>
          Sent {weekdayDate(submission.sentOn)}, {submission.sentAt}
        </p>
        <h1 ref={heading} className="display" tabIndex={-1}>
          Thank you, {data.patient.name.split(' ')[0]}.
        </h1>
        <p className="lead">
          {upload ? 'Your report is with the Serova team. That’s all we need from you for now.' : 'Your request is with the Serova team. We’ll follow up with you about getting your report.'}
        </p>
      </header>
      <Section id="request" label="What happens now" aside={<WhatYouSent submission={submission} />}>
        <ol className="steps">
          {steps.map((step, i) => (
            <li key={step.what} className="step">
              <span className="step-n">{String(i + 1).padStart(2, '0')}</span>
              <span className="step-when">{step.when}</span>
              <span className="step-what">
                <span>{step.what}</span>
                {'detail' in step && step.detail && <span className="small">{step.detail}</span>}
              </span>
            </li>
          ))}
        </ol>
        <div className="actions">
          <a className="btn" href="#/">
            Back to Today
            <Arrow />
          </a>
        </div>
      </Section>
    </>
  );
}

function WhatYouSent({ submission }: { submission: Submission }) {
  const data = useCase();
  const review = dayMonth(data.request.review_date);
  return (
    <div className="aside-block sent-summary">
      <h3 className="aside-title">What you sent</h3>
      {submission.file && (
        <div className="sent-file">
          <FileGlyph name={submission.file.name} />
          <div>
            <p className="file-name">{submission.file.name}</p>
            <p className="file-meta">{fileSize(submission.file.size)}</p>
          </div>
        </div>
      )}
      {submission.organization && (
        <dl className="facts">
          <div>
            <dt>Who holds it</dt>
            <dd>{submission.organization}</dd>
          </div>
          <div>
            <dt>Their contact</dt>
            <dd>{submission.contact}</dd>
          </div>
        </dl>
      )}
      {submission.note && <p className="aside-quote">“{submission.note}”</p>}
      <dl className="facts">
        {submission.questions.length > 0 && (
          <div>
            <dt>Questions</dt>
            <dd>
              {plural(submission.questions.length, 'question')} for {review}
            </dd>
          </div>
        )}
        <div>
          <dt>Status</dt>
          <dd>
            <span className="pill">{statusLabel(submission.status)}</span>
          </dd>
        </div>
      </dl>
    </div>
  );
}
