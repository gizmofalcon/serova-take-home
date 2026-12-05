import type { ReactNode } from 'react';

/* The few icons the portal uses, drawn on a 16-unit grid at 1.5 so they sit with the weight of the text. They take
   the colour of the text around them and are hidden from screen readers; the button or label says what they mean. */
function Icon({ size = 16, children }: { size?: number; children: ReactNode }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

type Props = { size?: number };

export const Check = ({ size = 14 }: Props) => (
  <Icon size={size}>
    <path d="M3.5 8.3l2.8 2.8L12.5 4.8" />
  </Icon>
);
export const Cross = ({ size = 12 }: Props) => (
  <Icon size={size}>
    <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
  </Icon>
);
export const Arrow = ({ size = 15 }: Props) => (
  <Icon size={size}>
    <path d="M3 8h9.5M8.5 4l4 4-4 4" />
  </Icon>
);
export const Back = ({ size = 15 }: Props) => (
  <Icon size={size}>
    <path d="M13 8H3.5M7.5 4l-4 4 4 4" />
  </Icon>
);
export const Upload = ({ size = 16 }: Props) => (
  <Icon size={size}>
    <path d="M8 10.5V2.8M4.8 6L8 2.8 11.2 6M2.8 10v1.7a1.5 1.5 0 0 0 1.5 1.5h7.4a1.5 1.5 0 0 0 1.5-1.5V10" />
  </Icon>
);
export const Ask = ({ size = 16 }: Props) => (
  <Icon size={size}>
    <path d="M3 4.8A1.8 1.8 0 0 1 4.8 3h6.4A1.8 1.8 0 0 1 13 4.8v4a1.8 1.8 0 0 1-1.8 1.8H7.2l-2.6 2.2v-2.2A1.8 1.8 0 0 1 3 8.8Z" />
  </Icon>
);
export const Search = ({ size = 16 }: Props) => (
  <Icon size={size}>
    <circle cx="7" cy="7" r="4.3" />
    <path d="M10.3 10.3l3.2 3.2" />
  </Icon>
);
export const Lock = ({ size = 14 }: Props) => (
  <Icon size={size}>
    <rect x="3.5" y="7.2" width="9" height="6.3" rx="1.6" />
    <path d="M5.6 7.2V5.4a2.4 2.4 0 0 1 4.8 0v1.8" />
  </Icon>
);
export const Key = ({ size = 16 }: Props) => (
  <Icon size={size}>
    <circle cx="5.4" cy="8" r="2.6" />
    <path d="M8 8h5.4M11.3 8v2.1M13.4 8v1.5" />
  </Icon>
);
export const Plus = ({ size = 14 }: Props) => (
  <Icon size={size}>
    <path d="M8 3.5v9M3.5 8h9" />
  </Icon>
);

/** A page with its type on a tag: PDF, JPG, PNG. */
export function FileGlyph({ name }: { name: string }) {
  const type = (name.split('.').pop() ?? '').toUpperCase().replace('JPEG', 'JPG').slice(0, 4);
  return (
    <svg className="file-glyph" width="26" height="31" viewBox="0 0 30 36" aria-hidden="true" focusable="false">
      <path className="file-sheet" d="M4 2.5A1.5 1.5 0 0 1 5.5 1H19l8 8v24.5a1.5 1.5 0 0 1-1.5 1.5h-20A1.5 1.5 0 0 1 4 33.5Z" />
      <path className="file-fold" d="M19 1v6.5A1.5 1.5 0 0 0 20.5 9H27" />
      <rect className="file-tag" x="1" y="19" width="20" height="10" rx="2" />
      <text className="file-type" x="11" y="26.3">
        {type}
      </text>
    </svg>
  );
}
