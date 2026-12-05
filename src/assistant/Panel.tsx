import { Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Arrow, Check, Cross } from '../components/Icon';
import { Mark } from '../components/Logo';
import { useCase } from '../data/CaseContext';
import { dayMonth } from '../lib/dates';
import { curly } from '../lib/format';
import { ASSISTANT } from './name';
import { usePresence } from '../lib/motion';
import { navigate, type PageId } from '../lib/route';
import {
  addQuestion,
  askAssistant,
  choosePath,
  closeAssistant,
  focusCells,
  logDone,
  markNoteAdded,
  prepareHelp,
  showMe,
  showToast,
  usePortal,
  type ActiveNote,
} from '../state/portal';
import { followUps, suggestions, type Action } from './answer';

const PAGE_NAMES: Record<PageId, string> = {
  today: 'Today',
  results: 'Results',
  profile: 'Your profile',
  request: 'the request',
  scans: 'Scans',
  'care-team': 'Care team',
};

/* Sage's panel. It slides in beside the page when you ask something, and the page stays where it is. It reads for
   a moment, answers in two or three sentences from your record (arriving a word at a time), says where that came from, lights the part of the
   page it's about, and offers what you might ask next. It acts only when you press one of its buttons. */
export function AssistantPanel({ page }: { page: PageId }) {
  const data = useCase();
  const { open, reading, note } = usePortal((s) => s.assistant);
  const sent = usePortal((s) => s.submission !== null);
  const present = usePresence(open, 220);
  const [text, setText] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);

  // an empty panel is waiting for a question, so the field takes focus
  useEffect(() => {
    if (open && !reading && !note) field.current?.focus();
  }, [open, reading, note]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') closeAssistant();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!present) return null;

  const ask = (question: string) => {
    const q = question.trim();
    if (!q) return;
    setText('');
    void askAssistant(q, data, page);
  };
  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      ask(text);
    }
  };
  const offers = note ? followUps(note.answer, data, sent) : suggestions(page, data, sent);

  return (
    <aside className="assistant" data-state={open ? 'open' : 'closed'} aria-label={ASSISTANT}>
      <header className="assistant-head">
        <span className="assistant-name">
          <Mark size={16} />
          {ASSISTANT}
        </span>
        <button type="button" className="icon-button" aria-label="Close" onClick={closeAssistant}>
          <Cross />
        </button>
      </header>

      <div className="assistant-body" aria-live="polite">
        {reading && <Reading question={reading} />}
        {note && <Answer key={note.id} note={note} page={page} />}
        {!reading && !note && (
          <p className="assistant-intro">
            Ask about your results, your profile or your scan report. Answers come from your record, and say where.
          </p>
        )}
        {!reading && offers.length > 0 && (
          <div className="offers" style={{ '--i': note ? wordsIn(note.answer.body) + 6 : 0 } as CSSProperties}>
            {note && <p className="offers-label">You could also ask</p>}
            {offers.map((offer) => (
              <button key={offer} type="button" className="offer" onClick={() => ask(offer)}>
                {offer}
              </button>
            ))}
          </div>
        )}
      </div>

      <form
        className="assistant-ask"
        onSubmit={(event) => {
          event.preventDefault();
          ask(text);
        }}
      >
        <label className="sr-only" htmlFor="ask-assistant">
          Ask {ASSISTANT}
        </label>
        <textarea
          id="ask-assistant"
          ref={field}
          rows={1}
          value={text}
          maxLength={300}
          placeholder={note ? 'Ask something else' : 'Ask a question'}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKey}
        />
        <button type="submit" className="send" aria-label="Ask" disabled={!text.trim()}>
          <Arrow />
        </button>
      </form>
    </aside>
  );
}

/** While Sage reads: the question, and its mark's slices moving like a scanner. */
export function Reading({ question }: { question: string }) {
  return (
    <div className="reading">
      <p className="answer-q">{question}</p>
      <p className="reading-line">
        <Mark size={18} className="reading-mark" />
        Reading your record
      </p>
    </div>
  );
}

/** How many words an answer has: its pieces arrive one after another, so what follows the words waits for them. */
export const wordsIn = (body: string) => curly(body).split(/\s+/).filter(Boolean).length;

/** The answer: the question echoed, the answer arriving a word at a time (Sage working it out, rather than all at
    once), its source, and what Sage can do next, once the words are in. */
export function Answer({ note, page, onClose }: { note: ActiveNote; page: PageId; onClose?: () => void }) {
  const { answer } = note;
  const words = curly(answer.body).split(/\s+/).filter(Boolean);
  const elsewhere = answer.place.page !== page;
  return (
    <div className="answer">
      <div className="answer-top">
        <p className="answer-q">{answer.question}</p>
        {onClose && (
          <button type="button" className="icon-button" aria-label="Close the answer" title="Close" onClick={onClose}>
            <Cross />
          </button>
        )}
      </div>
      <p className="answer-body">
        {words.map((word, i) => (
          <Fragment key={i}>
            <span style={{ '--i': i } as CSSProperties}>{word}</span>
            {i < words.length - 1 && ' '}
          </Fragment>
        ))}
      </p>
      {answer.source && (
        <p className="answer-source" style={{ '--i': words.length + 2 } as CSSProperties}>
          <Mark size={12} />
          {curly(answer.source)}
        </p>
      )}
      <div className="answer-actions" style={{ '--i': words.length + 4 } as CSSProperties}>
        {answer.actions.map((action, i) => (
          <AnswerAction key={i} action={action} note={note} primary={i === 0} />
        ))}
        {elsewhere && (
          <button type="button" className="btn sm" onClick={() => showMe(answer)}>
            Show me on {PAGE_NAMES[answer.place.page]}
            <Arrow size={13} />
          </button>
        )}
      </div>
    </div>
  );
}

function AnswerAction({ action, note, primary }: { action: Action; note: ActiveNote; primary: boolean }) {
  const data = useCase();
  // already on the list (from this answer, or from follow mode, which keeps no answer of its own)
  const asked = usePortal((s) => action.kind === 'add-question' && s.questions.some((q) => q.text.toLowerCase() === action.question.toLowerCase()));
  const review = dayMonth(data.request.review_date);
  const style = `btn sm${primary ? ' go' : ''}`;
  switch (action.kind) {
    case 'add-question':
      return note.added || asked ? (
        <span className="btn sm done" role="status">
          <Check size={12} />
          Added for {review}
        </span>
      ) : (
        <button
          type="button"
          className={style}
          onClick={() => {
            if (addQuestion(action.question)) logDone(`Added a question for ${review}`);
            markNoteAdded();
            showToast(`Added to your questions for ${review}`);
          }}
        >
          Add to my questions for {review}
        </button>
      );
    case 'show-all-cells':
      return (
        <button type="button" className={style} onClick={() => focusCells({ family: null })}>
          Show all cells
        </button>
      );
    case 'prepare-help':
      return (
        <button
          type="button"
          className={style}
          onClick={() => {
            prepareHelp(action.organization);
            if (action.organization) logDone(`Prepared a request to ${action.organization}`);
            navigate('request', { section: 'request' });
          }}
        >
          Fill in the request
        </button>
      );
    case 'go':
      return (
        <button
          type="button"
          className={style}
          onClick={() => {
            if (action.path) choosePath(action.path);
            navigate(action.page, { section: action.section });
          }}
        >
          {action.label}
        </button>
      );
  }
}
