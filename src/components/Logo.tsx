import type { CSSProperties } from 'react';
import { MARK_BOX, MARK_STRIPES } from './markPaths';

/* Serova's mark (the eight stripes from the take-home's brand folder) with the name set in the serif the pages use.
   It takes the colour of the text around it: slate in the navigation. */
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <span className="logo" style={{ '--logo-size': `${size}px` } as CSSProperties}>
      <MarkSvg className="logo-mark" />
      <span className="logo-word">Serova</span>
    </span>
  );
}

/** The mark alone: on everything Sage, the assistant, wrote or did. */
export function Mark({ size = 14, className = '' }: { size?: number; className?: string }) {
  return <MarkSvg className={`mark ${className}`} style={{ width: size, height: size }} />;
}

function MarkSvg({ className, style }: { className: string; style?: CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox={`0 0 ${MARK_BOX} ${MARK_BOX}`} aria-hidden="true" focusable="false">
      {MARK_STRIPES.map((d, i) => (
        <path key={i} d={d} style={{ '--i': i } as CSSProperties} />
      ))}
    </svg>
  );
}
