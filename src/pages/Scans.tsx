import { Arrow } from '../components/Icon';
import { PageHead, Section } from '../components/Section';
import { useCase } from '../data/CaseContext';
import { clinicalContact, shortName } from '../data/case';
import { dayMonth, fullDate } from '../lib/dates';
import { usePortal } from '../state/portal';
import { statusLabel } from '../state/request';

/* Scans, newest first: the two that have been reviewed, with the treating team's words, and the latest one, whose
   report has been asked for. Sending a response doesn't review the scan; it stays unreviewed until the case review. */
export function Scans() {
  const data = useCase();
  const submission = usePortal((s) => s.submission);
  const lead = shortName(clinicalContact(data).name);
  const scans = [...data.scans].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PageHead title="Scans" />
      <Section id="scans">
        <ul className="list">
          {scans.map((scan) => {
            const asked = scan.id === data.request.scan_id && scan.report_status === 'requested';
            let detail = scan.summary ?? '';
            let status = <span className="pill grey">Reviewed</span>;
            if (asked && !submission) {
              detail = `${lead} has asked for the written report. Its findings aren’t available yet.`;
              status = (
                <a className="link" href="#/request">
                  Send the report
                  <Arrow />
                </a>
              );
            } else if (asked && submission) {
              detail =
                submission.path === 'upload'
                  ? `You sent the report on ${dayMonth(submission.sentOn)}. Its findings aren’t available until it’s been reviewed.`
                  : `You asked us to get the report from ${submission.organization}. Its findings aren’t available yet.`;
              status = <span className="pill">{statusLabel(submission.status)}</span>;
            }
            return (
              <li key={scan.id} className="list-row" data-sage={`scan:${scan.id}`}>
                <span className="list-date">{fullDate(scan.date)}</span>
                <div className="list-main">
                  <p className="list-name">{scan.type} scan</p>
                  <p className="list-detail">{detail}</p>
                </div>
                <span className="list-end">{status}</span>
              </li>
            );
          })}
        </ul>
      </Section>
    </>
  );
}
