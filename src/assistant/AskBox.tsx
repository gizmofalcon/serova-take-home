import { Mark } from '../components/Logo';
import { openAssistant, usePortal } from '../state/portal';

/* "Ask Serova", in the navigation: opens Serova's panel beside the page, ready for a question. */
export function AskBox() {
  const open = usePortal((s) => s.assistant.open);
  return (
    <button type="button" className="ask-button" aria-expanded={open} onClick={openAssistant}>
      <Mark size={14} />
      Ask Serova
    </button>
  );
}
