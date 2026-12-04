import { useEffect, useState } from 'react';
import { Mark } from './Logo';
import { usePresence } from '../lib/motion';
import { usePortal } from '../state/portal';

/* A short line at the bottom of the screen after the assistant did something, like adding a question. It arrives
   from below, stays a moment, and leaves faster than it came. */
export function Toast() {
  const toast = usePortal((s) => s.toast);
  const [shown, setShown] = useState(toast);
  if (toast && toast !== shown) setShown(toast);
  const present = usePresence(Boolean(toast), 160);
  useEffect(() => {
    if (!present) setShown(null);
  }, [present]);

  return (
    <div className="toast-region" role="status" aria-live="polite">
      {present && shown && (
        <div className="toast" data-state={toast ? 'open' : 'closed'} key={shown.id}>
          <Mark size={14} />
          {shown.text}
        </div>
      )}
    </div>
  );
}
