import { useEffect, useState } from 'react';
import { Check, Cross } from '../../components/Icon';
import { Mark } from '../../components/Logo';
import { useCase } from '../../data/CaseContext';
import { clinicalContact, requestedScan, shortName } from '../../data/case';
import { dayMonth, fullDate } from '../../lib/dates';
import { readReport, type ReportFacts } from '../../lib/pdf';
import { logDone, portal, usePortal } from '../../state/portal';
import { checkReport, extensionOf, type ReportCheck as Check_ } from '../../state/request';

/* The report check, in the margin of the upload path. Serova reads the lines the report states about itself (patient,
   scan, date) and compares them with the request, so a patient who picked their August report by mistake hears about
   it before sending. It never reads findings and never blocks sending: our reading could be wrong, and the care team
   checks every report anyway. */
export function ReportCheck() {
  const data = useCase();
  const attachment = usePortal((s) => s.attachment);
  const [result, setResult] = useState<{ file: File; check: Check_ } | null>(null);
  const scan = requestedScan(data);
  const lead = shortName(clinicalContact(data).name);

  useEffect(() => {
    if (!attachment) return;
    let current = true;
    const file = attachment.file;
    const read: Promise<ReportFacts | null> = extensionOf(file.name) === '.pdf' ? readReport(file) : Promise.resolve(null);
    read
      .catch(() => null)
      .then((facts) => {
        if (!current) return;
        const check = checkReport(facts, { scanDate: scan.date, patientId: data.patient.id });
        setResult({ file, check });
        if (check.kind !== 'unread' && !portal.get().done.some((d) => d.text === 'Checked your report')) logDone('Checked your report');
      });
    return () => {
      current = false;
    };
  }, [attachment, scan.date, data.patient.id]);

  if (!attachment) {
    return (
      <div className="check-empty">
        <p>Add the report and we’ll check it’s the one {lead} needs.</p>
      </div>
    );
  }

  const check = result?.file === attachment.file ? result.check : null;
  return (
    <div className="report-check" aria-live="polite">
      <h3 className="aside-title">
        <Mark size={13} />
        {check ? 'Report check' : 'Checking your report'}
      </h3>
      {check && 'facts' in check && <Sketch facts={check.facts} ok={check.kind === 'match'} />}
      {check && <Findings check={check} />}
      {check && <Outcome check={check} wanted={scan.date} lead={lead} />}
    </div>
  );
}

/** The report's first page, drawn from what was read: its header lines, and grey bars where its text is. */
function Sketch({ facts, ok }: { facts: ReportFacts; ok: boolean }) {
  return (
    <div className="sketch" aria-hidden="true">
      {facts.title && <p className="sketch-title">{facts.title}</p>}
      {facts.place && <p className="sketch-place">{facts.place}</p>}
      <dl className="sketch-facts">
        {facts.patientName && (
          <>
            <dt>Patient</dt>
            <dd>
              {facts.patientName} ({facts.patientId})
            </dd>
          </>
        )}
        {facts.scanDate && (
          <>
            <dt>Scan</dt>
            <dd className={`sketch-mark ${ok ? 'ok' : 'bad'}`}>
              {facts.scanType}, {fullDate(facts.scanDate)}
            </dd>
          </>
        )}
      </dl>
      <p className="sketch-section">Report</p>
      <i className="sketch-line" />
      <i className="sketch-line" />
      <i className="sketch-line" />
      <i className="sketch-line short" />
    </div>
  );
}

function Findings({ check }: { check: Check_ }) {
  const data = useCase();
  const rows: { ok: boolean; text: string }[] = [];
  if (check.kind === 'unread') return null;
  const facts = check.facts;
  if (facts.scanDate) rows.push({ ok: check.kind === 'match', text: `${facts.scanType ?? 'Scan'} scan on ${dayMonth(facts.scanDate)}` });
  if (facts.patientId) rows.push({ ok: check.kind !== 'other-patient', text: facts.patientId === data.patient.id ? 'Your name and case number' : 'Another patient' });
  rows.push({ ok: true, text: 'A written report, not images' });
  return (
    <ul className="findings">
      {rows.map((row) => (
        <li key={row.text} data-ok={row.ok || undefined}>
          <i className="finding-icon">{row.ok ? <Check size={11} /> : <Cross size={10} />}</i>
          {row.text}
        </li>
      ))}
    </ul>
  );
}

function Outcome({ check, wanted, lead }: { check: Check_; wanted: string; lead: string }) {
  switch (check.kind) {
    case 'match':
      return null;
    case 'other-scan':
      return (
        <div className="warning" role="alert">
          <p className="warning-title">This is your {dayMonth(check.date)} report</p>
          <p>
            {lead} needs the one from your scan on {dayMonth(wanted)}. Choose another file, or send this one if you're sure.
          </p>
        </div>
      );
    case 'other-patient':
      return (
        <div className="warning" role="alert">
          <p className="warning-title">This report names someone else</p>
          <p>Check you’ve chosen your own report.</p>
        </div>
      );
    case 'unread':
      return (
        <p className="aside-text">
          {check.reason === 'image' ? 'Photos of a report can’t be read here.' : 'We couldn’t read the date on this file.'} Check it’s the report from your {dayMonth(wanted)} scan.
        </p>
      );
  }
}
