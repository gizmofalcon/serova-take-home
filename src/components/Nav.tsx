import { useCallback, useRef, useState } from 'react';
import { useCase } from '../data/CaseContext';
import { weekdayDate } from '../lib/dates';
import { hrefTo, type PageId, type Route } from '../lib/route';
import { resetDemo, signOut, usePortal } from '../state/portal';
import { Logo } from './Logo';
import { Popover } from './Popover';
import { QuestionsButton } from './Questions';

const PAGES: { id: PageId; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'results', label: 'Results' },
  { id: 'profile', label: 'Your profile' },
  { id: 'scans', label: 'Scans' },
  { id: 'care-team', label: 'Care team' },
];

/* The navigation: Serova's logo, five plain links, the questions for the case review, and at the foot,
   who this is, when the case review is, and the two ways out: starting the demo over, and signing out. On narrow
   screens it becomes a bar across the top. */
export function Nav({ route }: { route: Route }) {
  const data = useCase();
  const seenResults = usePortal((s) => s.seenResults);
  // the request is reached from Today, so Today stays lit while it's open
  const lit = route.page === 'request' ? 'today' : route.page;

  return (
    <header className="nav">
      <a className="nav-brand" href="#/" aria-label="Serova, Today">
        <Logo size={22} />
      </a>
      <nav className="nav-pages" aria-label="Pages">
        {PAGES.map((page) => (
          <a
            key={page.id}
            className="nav-item"
            href={hrefTo(page.id)}
            aria-current={route.page === page.id ? 'page' : undefined}
            data-lit={lit === page.id || undefined}
          >
            {page.label}
            {page.id === 'results' && !seenResults && <i className="nav-new" title="New results" aria-label="new" />}
          </a>
        ))}
      </nav>
      <div className="nav-tools">
        <QuestionsButton />
      </div>
      <footer className="nav-foot">
        <p className="nav-person">{data.patient.name}</p>
        <p className="nav-status">
          <i aria-hidden="true" />
          Case review {weekdayDate(data.request.review_date)}
        </p>
        <div className="nav-actions">
          <ResetButton />
          <button type="button" className="reset-button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </footer>
    </header>
  );
}

/** Starts the demo over, after asking, so reviewers can try the other path. */
function ResetButton() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  return (
    <div className="reset">
      <button ref={button} type="button" className="reset-button" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)}>
        Reset demo
      </button>
      <Popover open={open} onClose={close} anchor={button} label="Reset the demo" className="reset-pop">
        <p className="pop-title">Start the demo over?</p>
        <p className="pop-text">This clears your draft, your questions and what you sent. The case goes back to how it was supplied.</p>
        <div className="pop-actions">
          <button
            type="button"
            className="btn sm go"
            onClick={() => {
              close();
              void resetDemo();
            }}
          >
            Reset
          </button>
          <button type="button" className="btn sm" onClick={close}>
            Cancel
          </button>
        </div>
      </Popover>
    </div>
  );
}
