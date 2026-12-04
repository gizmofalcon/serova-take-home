import { useEffect, useRef, type HTMLAttributes, type ReactNode, type RefObject } from 'react';
import { usePresence } from '../lib/motion';

/* Something that opens over the page from a button: it grows out of that button (transform-origin, set in CSS per
   use), closes on Escape or a click elsewhere, gives focus back to the button, and plays a quicker exit than its
   entrance. Anything else passed (a position, pointer handlers) goes on the card itself. */
type Props = Omit<HTMLAttributes<HTMLDivElement>, 'role'> & {
  open: boolean;
  onClose: () => void;
  anchor: RefObject<HTMLElement | null>;
  label: string;
  className?: string;
  children: ReactNode;
};

export function Popover({ open, onClose, anchor, label, className = '', children, ...card }: Props) {
  const present = usePresence(open);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onClose();
      anchor.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !anchor.current?.contains(target)) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open, onClose, anchor]);

  if (!present) return null;
  return (
    <div {...card} ref={panel} role="dialog" aria-label={label} className={`popover ${className}`} data-state={open ? 'open' : 'closed'}>
      {children}
    </div>
  );
}
