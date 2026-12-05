import type { MouseEvent } from 'react';
import { Arrow } from '../components/Icon';
import { PageHead, Section } from '../components/Section';
import { useCase } from '../data/CaseContext';
import { clinicalContact, oncologist } from '../data/case';
import type { Person } from '../data/types';
import { weekdayDate } from '../lib/dates';
import { navigate } from '../lib/route';

/* The care team: who each person is and, where the record says, what they do for the patient (no contact details are
   supplied, so none are invented). Then the latest note from the clinical contact in full, signed, with links to the
   results it talks about. Today quotes one of its sentences. */
export function CareTeam() {
  const data = useCase();
  const update = data.clinical_update;
  const review = weekdayDate(data.request.review_date);

  // only what the record supports: the note's author reviews the results; the treating team records and confirms doses
  const whatTheyDo = (person: Person) => {
    if (person === clinicalContact(data)) return `Wrote your latest note, and reviews your results with your scan report on ${review}.`;
    if (person === oncologist(data)) return 'Your treating team records your doses and confirms the planned ones.';
    return null;
  };
  const toResults = (section: string) => (event: MouseEvent) => {
    event.preventDefault();
    navigate('results', { section });
  };

  return (
    <>
      <PageHead title="Care team" />
      <Section id="team">
        <ul className="list">
          {data.care_team.map((person, i) => (
            <li key={person.name} className="list-row" data-sage={`person:${i}`}>
              <div className="list-main">
                <p className="list-name">{person.name}</p>
                <p className="list-detail">
                  {person.role}
                  {person.organization ? `, ${person.organization}` : ''}
                </p>
                {whatTheyDo(person) && <p className="list-detail ink">{whatTheyDo(person)}</p>}
              </div>
            </li>
          ))}
        </ul>
      </Section>
      <Section id="note" label="Latest note from your care team">
        <h3 className="result-title">{update.headline}</h3>
        <p className="letter">{update.body}</p>
        <p className="small">
          {update.author}, {update.role}, {weekdayDate(update.date)}
        </p>
        <div className="actions note-links">
          <a className="link" href="#/results" onClick={toResults('dna')}>
            {data.blood_monitoring.label}
            <Arrow size={14} />
          </a>
          <a className="link" href="#/results" onClick={toResults('immune')}>
            Immune response
            <Arrow size={14} />
          </a>
        </div>
      </Section>
    </>
  );
}
