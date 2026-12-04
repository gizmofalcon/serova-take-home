import { useCallback, useRef, useState, type FormEvent } from 'react';
import { useCase } from '../data/CaseContext';
import { dayMonth, weekdayDate } from '../lib/dates';
import { addQuestion, removeQuestion, usePortal } from '../state/portal';
import { Cross } from './Icon';
import { Popover } from './Popover';

/* The questions for the case review. People forget what they meant to ask once they're in the room, so the portal
   keeps a list: typed here, or added from one of Serova's answers. They can go with the scan report. */
export function QuestionList({ autoFocus = false }: { autoFocus?: boolean }) {
  const questions = usePortal((s) => s.questions);
  return (
    <div className="question-block">
      {questions.length > 0 && (
        <ol className="question-list">
          {questions.map((q) => (
            <li key={q.id}>
              <span>{q.text}</span>
              <button type="button" className="icon-button" aria-label={`Remove “${q.text}”`} title="Remove" onClick={() => removeQuestion(q.id)}>
                <Cross />
              </button>
            </li>
          ))}
        </ol>
      )}
      <AddQuestion autoFocus={autoFocus} empty={questions.length === 0} />
    </div>
  );
}

function AddQuestion({ autoFocus, empty }: { autoFocus: boolean; empty: boolean }) {
  const [text, setText] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (addQuestion(text)) setText('');
  };
  return (
    <form className="add-question" onSubmit={submit}>
      <label className="sr-only" htmlFor={autoFocus ? 'new-question-pop' : 'new-question'}>
        Add a question
      </label>
      <input
        id={autoFocus ? 'new-question-pop' : 'new-question'}
        className="field"
        value={text}
        maxLength={240}
        placeholder={empty ? 'Something you’d like to ask' : 'Add another question'}
        onChange={(e) => setText(e.target.value)}
        autoFocus={autoFocus}
      />
      <button type="submit" className="btn sm" disabled={!text.trim()}>
        Add
      </button>
    </form>
  );
}

/** "Questions for 5 Nov", in the navigation: the same list, in a popover. */
export function QuestionsButton() {
  const data = useCase();
  const count = usePortal((s) => s.questions.length);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const review = data.request.review_date;

  return (
    <div className="questions">
      <button ref={button} type="button" className="nav-item questions-button" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)}>
        Questions for {dayMonth(review)}
        {count > 0 && (
          <span className="count" key={count} aria-label={`${count} so far`}>
            {count}
          </span>
        )}
      </button>
      <Popover open={open} onClose={close} anchor={button} label={`Questions for your case review, ${weekdayDate(review)}`} className="questions-pop">
        <p className="pop-title">For your case review, {weekdayDate(review)}</p>
        <QuestionList autoFocus />
      </Popover>
    </div>
  );
}
