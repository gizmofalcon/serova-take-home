import { useCallback, useRef, useState } from 'react';
import { Check } from '../../components/Icon';
import { Popover } from '../../components/Popover';
import { discardDraft, showToast, usePortal } from '../../state/portal';

/** "Today / Scan report": who asked and when is in the line under the title. */
export function RequestCrumb() {
  return (
    <>
      <a href="#/">Today</a>
      <span className="crumb-sep" aria-hidden="true">
        /
      </span>
      Scan report
    </>
  );
}

/** Says the draft is saved, and only when it is. */
export function Saved() {
  const saved = usePortal((s) => s.saved);
  return (
    <p className="saved" role="status">
      {saved ? (
        <>
          <Check size={13} />
          Draft saved
        </>
      ) : (
        'This browser won’t keep a draft. Send it before you leave.'
      )}
    </p>
  );
}

/** Throws the draft away (both paths and the file), after asking, so starting over is always possible. */
export function DiscardDraft() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const discard = () => {
    close();
    discardDraft();
    showToast('Draft discarded');
    requestAnimationFrame(() => document.getElementById('path-upload')?.focus());
  };
  return (
    <div className="discard">
      <button ref={button} type="button" className="text-button" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)}>
        Discard draft
      </button>
      <Popover open={open} onClose={close} anchor={button} label="Discard your draft" className="discard-pop">
        <p className="pop-title">Discard your draft?</p>
        <p className="pop-text">This clears what you’ve written and any file. You can start again whenever you like.</p>
        <div className="pop-actions">
          <button type="button" className="btn sm go" onClick={discard}>
            Discard
          </button>
          <button type="button" className="btn sm" onClick={close}>
            Keep it
          </button>
        </div>
      </Popover>
    </div>
  );
}
