import type { ReactNode } from 'react';
import type { SectionId } from '../assistant/answer';
import { usePortal } from '../state/portal';

/* A part of a page: a quiet label, its content on a white panel, and a margin beside it for small facts. When one of
   Serova's answers is about this section, the panel is lit while the answer is open. */
type Props = {
  id: SectionId;
  label?: string;
  /** "task" is the one panel that asks something of the patient: a soft green, never an alarm. */
  tone?: 'task';
  aside?: ReactNode;
  children: ReactNode;
};

export function Section({ id, label, tone, aside, children }: Props) {
  const lit = usePortal((s) => s.spotlight?.section === id);
  return (
    <section id={id} className="section" aria-label={label} data-spotlight={lit || undefined}>
      {label && <h2 className="section-label">{label}</h2>}
      <div className="panel" data-tone={tone}>
        {children}
      </div>
      {aside && <div className="section-aside">{aside}</div>}
    </section>
  );
}

/** The top of a page: its title, a line or two under it in the care team's voice, and any facts that frame the page
    (who asked, by when), each its own span. */
export function PageHead({ title, lead, crumb, meta }: { title: ReactNode; lead?: ReactNode; crumb?: ReactNode; meta?: ReactNode }) {
  return (
    <header className="page-head">
      {crumb && <div className="crumb">{crumb}</div>}
      <h1 className="display">{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      {meta && <p className="page-meta">{meta}</p>}
    </header>
  );
}
