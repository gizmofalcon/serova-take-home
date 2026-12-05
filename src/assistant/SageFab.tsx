import { openAssistant, setOrbPointed, usePortal } from '../state/portal';
import { LiveOrb } from './LiveOrb';
import { ASSISTANT } from './name';

/* Sage on a phone: a small floating button at the top right, with a live orb, that opens Sage's sheet. There's no
   room for Sage's column there, so this is where the orb on Today flies to as the page scrolls; until it lands, the
   button stays closed up, and it opens out from its orb once the orb is in it. Hidden on wide windows. */
export function SageFab({ dock }: { dock: boolean }) {
  const open = usePortal((s) => s.assistant.open);
  const home = usePortal((s) => s.orbHome);
  const waiting = dock && home;
  return (
    <button
      type="button"
      className="sage-fab"
      data-dock-target
      data-hidden={waiting || undefined}
      inert={waiting}
      aria-expanded={open}
      onClick={openAssistant}
      onPointerEnter={() => setOrbPointed(true)}
      onPointerLeave={() => setOrbPointed(false)}
    >
      <LiveOrb size={22} paused={waiting} />
      {ASSISTANT}
    </button>
  );
}
