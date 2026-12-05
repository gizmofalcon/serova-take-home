import type { MouseEvent } from 'react';
import { Arrow, Ask, Check, Upload } from '../components/Icon';
import { Mark } from '../components/Logo';
import { QuestionList } from '../components/Questions';
import { PageHead, SageIntro, Section } from '../components/Section';
import { Term } from '../components/Term';
import { BloodChart } from '../charts/BloodChart';
import { Journey } from '../charts/Journey';
import { Rose } from '../charts/Rose';
import { suggestions } from '../assistant/answer';
import { Orb } from '../assistant/Orb';
import { useCase } from '../data/CaseContext';
import { bloodSummary, clinicalContact, dosesGiven, firstName, inWords, noteSentences, plannedDoses, requestedScan, shortName, statusWords } from '../data/case';
import type { IsoDay } from '../data/types';
import { dayMonth, fullDate, greeting, longDate, monthName, relativeDay, weekdayDate, weekdayName } from '../lib/dates';
import { navigate, type PageId } from '../lib/route';
import { useWide } from '../lib/useWide';
import { askAssistant, choosePath, usePortal } from '../state/portal';
import { draftStarted, statusLabel } from '../state/request';

/* Today. The greeting and the care team's opening words (who's looking at the results and when, and how much is
   asked: one thing, or nothing more) are the conversation, so on a wide window they open Sage's column, with the orb
   large and breathing; on a phone they top the page, the orb above them. The middle keeps to content, in the order
   someone opening it after "new results" needs it: what's new, the one thing to do with what comes after, the new
   results framed by the care team's words before the numbers, and where the treatment stands. */
export function Today() {
  const data = useCase();
  const wide = useWide();
  const submission = usePortal((s) => s.submission);
  const done = usePortal((s) => s.done.length > 0);
  const { latest } = bloodSummary(data);
  const lead = shortName(clinicalContact(data).name);
  const month = monthName(latest.date);
  const review = longDate(data.request.review_date);
  const intro = !submission
    ? `Your ${month} results are in. ${lead} will review them at your case review on ${review}. There’s just one thing we need from you before then.`
    : submission.path === 'upload'
      ? `We have your scan report and your ${month} results. ${lead} will review them together at your case review on ${review}.`
      : `Your ${month} results are in. ${lead} will review them at your case review on ${review}, and we’ll follow up with you about your scan report.`;

  const hello = `${greeting(new Date())}, ${firstName(data)}.`;

  return (
    <>
      {wide ? <h1 className="sr-only">Today</h1> : <PageHead above={<Orb />} title={hello} lead={intro} />}
      <SageIntro greeting={hello}>{intro}</SageIntro>
      <Section id="updates" label="Updates">
        <Updates />
      </Section>
      <Section id="needs" label="What happens next" sage={done ? <DoneLog /> : undefined}>
        <NextSteps />
      </Section>
      <Section id="changed" label={`Your new results, from ${dayMonth(latest.date)}`} sage={<AskAbout />}>
        <NewResults />
      </Section>
      <Section id="journey" label="Your treatment so far" sage={<TreatmentFacts />}>
        <TreatmentSummary />
        <Journey />
      </Section>
    </>
  );
}

/** The scan report (the one thing to do), the case review, the next doses: in the order they happen, each with how
    far away it is. */
function NextSteps() {
  const data = useCase();
  const submission = usePortal((s) => s.submission);
  const started = usePortal((s) => draftStarted(s.draft, s.attachment?.meta ?? s.lostFile));
  const request = data.request;
  const scan = requestedScan(data);
  const [dose, after] = plannedDoses(data);
  const lead = shortName(clinicalContact(data).name);

  return (
    <ol className="next">
      <li className="next-step" data-state={submission ? 'done' : 'todo'} data-sage="step:report">
        <span className="next-marker" aria-hidden="true">
          {submission ? <Check size={13} /> : 1}
        </span>
        <div className="next-body">
          {submission ? (
            <>
              <p className="next-when">
                Sent {weekdayDate(submission.sentOn)}
                <span className="pill">{statusLabel(submission.status)}</span>
              </p>
              <h3 className="next-title">{submission.path === 'upload' ? 'Your scan report is with us' : 'We’ll help you get your scan report'}</h3>
              <p className="next-text">{submission.nextStep}</p>
              <a className="link" href="#/request">
                See what you sent
                <Arrow size={14} />
              </a>
            </>
          ) : (
            <>
              <When day={request.requested_by_date} prefix="By" />
              <h3 className="next-title">Send your scan report</h3>
              <p className="next-text">
                The written report from your {scan.type} scan on {dayMonth(scan.date)}, so {lead} can read it alongside your new results. If you don’t have it,
                we can help you get it.
              </p>
              <div className="actions">
                {started ? (
                  <a className="btn go" href="#/request">
                    Continue your response
                    <Arrow />
                  </a>
                ) : (
                  <>
                    <a className="btn go" href="#/request" onClick={() => choosePath('upload')}>
                      <Upload />
                      Upload the report
                    </a>
                    <a className="btn" href="#/request" onClick={() => choosePath('help')}>
                      <Ask />
                      Ask us to get it
                    </a>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </li>
      <li className="next-step" data-sage="step:review">
        <span className="next-marker" aria-hidden="true">
          2
        </span>
        <div className="next-body">
          <When day={request.review_date} />
          <h3 className="next-title">Case review</h3>
          <p className="next-text">{lead} reviews your new results alongside your scan report and your treating team’s assessment.</p>
          <div className="next-questions">
            <p className="next-subtitle">Your questions for {weekdayName(request.review_date)}</p>
            <QuestionList />
          </div>
        </div>
      </li>
      {dose && (
        <li className="next-step" data-sage="step:dose">
          <span className="next-marker" aria-hidden="true">
            3
          </span>
          <div className="next-body">
            <When day={dose.date} />
            <h3 className="next-title">Dose {dose.number}</h3>
            <p className="next-text">
              Planned, to be confirmed by your treating team.{after && ` Dose ${after.number} is planned for ${weekdayDate(after.date)}.`}
            </p>
          </div>
        </li>
      )}
    </ol>
  );
}

/** "By Tue 3 Nov · in 4 days": a date, and how far it is from the record's today. */
function When({ day, prefix }: { day: IsoDay; prefix?: string }) {
  const data = useCase();
  return (
    <p className="next-when">
      {prefix && `${prefix} `}
      {weekdayDate(day)}
      <span className="when-sep" aria-hidden="true">
        ·
      </span>
      <span className="sr-only">, </span>
      {relativeDay(data.as_of, day)}
    </p>
  );
}

/** The record's updates, newest first, so a patient back after a while can catch up. The request's carries its live
    status; the results' is marked new until Results has been opened. */
function Updates() {
  const data = useCase();
  const submission = usePortal((s) => s.submission);
  const seenResults = usePortal((s) => s.seenResults);
  const updates = data.updates.map((update, i) => ({ ...update, i })).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <ul className="list updates">
      {updates.map((update) => {
          const isRequest = update.request_id === data.request.id;
          const isResults = !isRequest && /result/i.test(update.title);
          const href = isRequest ? '#/request' : isResults ? '#/results' : null;
          const status = isRequest
            ? submission
              ? statusLabel(submission.status)
              : `Due ${relativeDay(data.as_of, data.request.requested_by_date)}`
            : isResults && !seenResults
              ? 'New'
              : null;
          return (
            <li key={`${update.date} ${update.title}`} className="list-row update" data-sage={`update:${update.i}`}>
              <span className="list-date">{fullDate(update.date)}</span>
              <div className="list-main">
                {href ? (
                  <a className="list-name update-title" href={href}>
                    {update.title}
                  </a>
                ) : (
                  <p className="list-name">{update.title}</p>
                )}
                <p className="list-detail">{update.detail}</p>
              </div>
              {status && (
                <span className="list-end">
                  <span className="pill">{status}</span>
                </span>
              )}
            </li>
          );
        })}
    </ul>
  );
}

/** The two new results, with the care team's words before the numbers. */
function NewResults() {
  const data = useCase();
  const { latest, previous } = bloodSummary(data);
  const note = data.clinical_update;
  const said = noteSentences(data).find((s) => /neither test/i.test(s)) ?? noteSentences(data)[2];
  const compare = latest.value > previous.value ? 'Higher than' : latest.value < previous.value ? 'Lower than' : 'The same as';
  return (
    <>
      <figure className="said" data-sage="note:kleiner">
        <blockquote>“{said}”</blockquote>
        <figcaption>
          <span>
            {note.author}, {note.role}, {dayMonth(note.date)}
          </span>
          <a className="link" href="#/care-team" onClick={goTo('care-team', 'note')}>
            Read the full note
          </a>
        </figcaption>
      </figure>
      <div className="results-two">
        <div>
          <p className="caption">{data.blood_monitoring.label}</p>
          <h3 className="result-title">
            {compare} in {monthName(previous.date)}
          </h3>
          <p className="small">
            {latest.value} <Term id="ppm">{data.blood_monitoring.unit}</Term> on {dayMonth(latest.date)}
          </p>
          <BloodChart variant="mini" />
        </div>
        <div>
          <p className="caption">Immune response</p>
          <h3 className="result-title">Responses differ between targets</h3>
          <p className="small">
            T cells answering each of your {inWords(data.immune_response.targets.length)} <Term id="target">targets</Term>
          </p>
          <Rose />
        </div>
      </div>
      <a className="link" href="#/results">
        See your results in full
        <Arrow size={14} />
      </a>
    </>
  );
}

/** Where the treatment stands, in one line over the year so far. */
function TreatmentSummary() {
  const data = useCase();
  const given = dosesGiven(data);
  const latest = given.at(-1);
  return (
    <div className="journey-head">
      <h3 className="result-title">
        {given.length} of your {data.doses.length} doses given
      </h3>
      <p className="small">
        Your personalized vaccine, {data.vaccine.id}.{latest && ` Your latest dose was on ${weekdayDate(latest.date)}.`}
      </p>
    </div>
  );
}

/** Beside the year line: the facts of the treatment, for anyone asked about them. */
function TreatmentFacts() {
  const data = useCase();
  const targets = data.vaccine.target_count;
  return (
    <dl className="facts treatment-facts">
      <div data-sage="fact:status">
        <dt>Status</dt>
        <dd className="strong">{statusWords(data.vaccine.status)}</dd>
      </div>
      <div data-sage="fact:diagnosis">
        <dt>Diagnosis</dt>
        <dd className="strong">{data.patient.diagnosis}</dd>
      </div>
      <div data-sage="fact:targets">
        <dt>Vaccine targets</dt>
        <dd>
          <a className="link" href="#/results" onClick={goTo('results', 'immune')} aria-label={`${targets} targets: see the immune response to each`}>
            {targets}
            <Arrow size={13} />
          </a>
        </dd>
      </div>
    </dl>
  );
}

/** Beside the results: an invitation to ask about them. */
function AskAbout() {
  const data = useCase();
  const sent = usePortal((s) => s.submission !== null);
  const offers = suggestions('results', data, sent).slice(0, 2);
  return (
    <div className="ask-about">
      <p className="aside-title">
        <Mark size={13} />
        Questions about these?
      </p>
      {offers.map((q) => (
        <button key={q} type="button" className="offer" onClick={() => void askAssistant(q, data, 'today')}>
          {q}
        </button>
      ))}
    </div>
  );
}

/** What Sage has done for the patient today, kept where they can see it. */
function DoneLog() {
  const done = usePortal((s) => s.done);
  if (done.length === 0) return null;
  return (
    <div className="aside-block done-log">
      <p className="aside-title">
        <Mark size={13} />
        Done for you today
      </p>
      <ul>
        {done.map((item) => (
          <li key={item.id}>{item.text}</li>
        ))}
      </ul>
    </div>
  );
}

/** A link's click handler that goes to a section of another page. */
const goTo = (page: PageId, section: string) => (event: MouseEvent) => {
  event.preventDefault();
  navigate(page, { section });
};
