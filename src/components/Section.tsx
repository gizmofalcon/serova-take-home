import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { suggestions, type SectionId } from '../assistant/answer';
import { SECTION_NAMES, sectionSummary } from '../assistant/explain';
import { useSageIntroSlot, useSageSlot } from '../assistant/slot';
import { useCase } from '../data/CaseContext';
import { useRoute } from '../lib/route';
import { useWide } from '../lib/useWide';
import { askAssistant, usePortal } from '../state/portal';

/* A part of a page: a quiet label and its content on a white panel. `sage` is what helps with it: on a wide window it
   goes to Sage's column while this section is the one being read, under Sage's line about the section; on a phone it
   follows the panel. When one of Sage's answers is about this section, the panel is lit while the answer is open.

   The whole section can be right-clicked to ask Sage about it (data-sage), and so can the marked things inside it. */
type Props = {
  id: SectionId;
  label?: string;
  /** "task" is the one panel that asks something of the patient: a soft green, never an alarm. */
  tone?: 'task';
  sage?: ReactNode;
  /** On a phone, show Sage's line about the section under the panel too, where it explains what the panel shows. */
  explainInline?: boolean;
  children: ReactNode;
};

export function Section({ id, label, tone, sage, explainInline = false, children }: Props) {
  const data = useCase();
  const lit = usePortal((s) => s.spotlight?.section === id);
  const reading = usePortal((s) => s.inView === id);
  const sent = usePortal((s) => s.submission);
  const wide = useWide();
  const slot = useSageSlot();
  const inline = explainInline ? sectionSummary(id, data, sent) : null;
  return (
    <section id={id} className="section" aria-label={label} data-spotlight={lit || undefined} data-sage={`section:${id}`}>
      {label && <h2 className="section-label">{label}</h2>}
      <div className="panel" data-tone={tone}>
        {children}
      </div>
      {(sage || inline) && !wide && (
        <div className="section-aside">
          {inline && <p className="aside-text">{inline}</p>}
          {sage}
        </div>
      )}
      {wide && reading && slot && createPortal(<ReadingNote id={id} label={label} extras={sage} />, slot)}
    </section>
  );
}

/** In Sage's column: the section's name, Sage's line about it, and what helps with it (or questions to ask). */
function ReadingNote({ id, label, extras }: { id: SectionId; label?: string; extras?: ReactNode }) {
  const data = useCase();
  const { page } = useRoute();
  const sent = usePortal((s) => s.submission);
  const summary = sectionSummary(id, data, sent);
  return (
    <div className="reading-note">
      <p className="reading-eyebrow">{label ?? SECTION_NAMES[id]}</p>
      {summary && <p className="reading-summary">{summary}</p>}
      {extras ? (
        <div className="reading-extras">{extras}</div>
      ) : (
        <div className="offers reading-offers">
          {suggestions(page, data, sent !== null)
            .slice(0, 2)
            .map((q) => (
              <button key={q} type="button" className="offer" onClick={() => void askAssistant(q, data, page)}>
                {q}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

/** The words that open a page in the care team's voice, and on Today the greeting. On a wide window they're the top
    of Sage's column, where the conversation is, and the middle keeps to the page's content; on a phone the page
    passes them to PageHead instead. */
export function SageIntro({ greeting, children }: { greeting?: ReactNode; children?: ReactNode }) {
  const wide = useWide();
  const slot = useSageIntroSlot();
  if (!wide || !slot) return null;
  return createPortal(
    <>
      {greeting && <p className="sage-greeting">{greeting}</p>}
      {children && <p className="sage-lead">{children}</p>}
    </>,
    slot,
  );
}

/** The top of a page: anything above the title (Today's orb, on a phone), its title, a line or two under it in the
    care team's voice, and any facts that frame the page (who asked, by when), each its own span. */
export function PageHead({ title, lead, crumb, meta, above }: { title: ReactNode; lead?: ReactNode; crumb?: ReactNode; meta?: ReactNode; above?: ReactNode }) {
  return (
    <header className="page-head">
      {above}
      {crumb && <div className="crumb">{crumb}</div>}
      <h1 className="display">{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      {meta && <p className="page-meta">{meta}</p>}
    </header>
  );
}
