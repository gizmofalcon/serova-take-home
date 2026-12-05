import { useEffect } from 'react';
import { Mark } from '../components/Logo';
import { PageHead, SageIntro, Section } from '../components/Section';
import { Term } from '../components/Term';
import { BloodChart } from '../charts/BloodChart';
import { ImmuneMultiples } from '../charts/ImmuneMultiples';
import { useCase } from '../data/CaseContext';
import { bloodSummary, clinicalContact, inWords, noteSentences, shortName } from '../data/case';
import { listAnd } from '../lib/format';
import { useWide } from '../lib/useWide';
import { dayMonth, longDate, monthName } from '../lib/dates';
import { askAssistant, markResultsSeen } from '../state/portal';

/* Your results: tumor DNA in blood and the immune response, each led by what it says in words, with the numbers
   after. Sage's line beside each says what the test can and can't tell you (explain.ts, sectionSummary). */
export function Results() {
  const data = useCase();
  const { latest, previous, below } = bloodSummary(data);
  const { targets } = data.immune_response;
  const unit = data.blood_monitoring.unit;
  const said = noteSentences(data).find((s) => /neither test/i.test(s));
  const lead = shortName(clinicalContact(data).name);
  const compare = latest.value > previous.value ? 'Higher than' : latest.value < previous.value ? 'Lower than' : 'The same as';
  const wide = useWide();
  // the care team's opening words: in Sage's column on a wide window, under the title on a phone
  const opening = `${said ?? ''} ${lead} will review them with your scan report on ${longDate(data.request.review_date)}.`;

  useEffect(() => {
    markResultsSeen();
  }, []);

  return (
    <>
      <PageHead title="Your results" lead={wide ? undefined : opening} />
      <SageIntro>{opening}</SageIntro>
      <Section id="dna" label={data.blood_monitoring.label} explainInline sage={<Ask question={`Is ${latest.value} worse than before?`} />}>
        <h3 className="result-title">
          {compare} in {monthName(previous.date)}
        </h3>
        <p className="small">
          {previous.value} <Term id="ppm">{unit}</Term> on {dayMonth(previous.date)} and {latest.value} {unit} on {dayMonth(latest.date)}.
          {below.length > 0 && (
            <>
              {' '}
              On {listAnd(below.map((r) => dayMonth(r.date)))} it was <Term id="detection-limit">too low to measure</Term>.
            </>
          )}
        </p>
        <BloodChart variant="full" />
      </Section>
      <Section id="immune" label="Immune response" explainInline sage={<Ask question="Why did NF1 go down?" />}>
        <h3 className="result-title">Responses differ between targets</h3>
        <p className="small">
          Responding <Term id="t-cells">T cells</Term> per million blood cells, for each of your {inWords(targets.length)} <Term id="target">targets</Term>, on one
          scale.
        </p>
        <ImmuneMultiples />
      </Section>
    </>
  );
}

function Ask({ question }: { question: string }) {
  const data = useCase();
  return (
    <button type="button" className="offer" onClick={() => void askAssistant(question, data, 'results')}>
      <Mark size={12} />
      {question}
    </button>
  );
}
