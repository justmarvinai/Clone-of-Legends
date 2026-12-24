import type { ReactNode } from 'react';

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' } as const;

/** Small signs drawn by hand, for everything that has no rendered picture. 24 × 24, in the colour of the text. */
const shapes = {
  gold: (
    <path
      d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 1.300l1.500 3.100 3.200-1.100-1.100 3.200 3.100 1.500-3.100 1.500 1.100 3.200-3.200-1.100-1.500 3.100-1.500-3.100-3.200 1.100 1.100-3.200-3.100-1.500 3.100-1.500-1.100-3.200 3.200 1.100z"
      fillRule="evenodd"
    />
  ),
  takedown: (
    <path d="M4 3l7.2 9.4L9 15l-2.6-2.4L4.6 14l2.6 2.8L4 20l1.4 1.4 3.4-3.3 2.6 2.7 1.5-1.7-2.3-2.7L20 6V3h-3l-4.4 5.4z" />
  ),
  tower: <path d="M6 3h3v2h2V3h2v2h2V3h3v6l-2 2v7l2 3H6l2-3v-7L6 9zm5 9v4h2v-4z" fillRule="evenodd" />,
  beacon: <path d="M12 2c4 4 4.4 6.4 2.8 9H19l-2.4 4H13v4h3v2H8v-2h3v-4H7.4L5 11h4.2C7 8.200 9 5 12 2z" />,
  minion: (
    <path
      d="M12 2.500c5 0 8 3.500 8 8.500v8l-4.500 2.500V14h-7v7.500L4 19v-8c0-5 3-8.500 8-8.500zm-1.200 3.500v5h2.400V6z"
      fillRule="evenodd"
    />
  ),
  lantern: <path d="M9 2h6v2h-2v2l5 3v9l-4 3h-4l-4-3V9l5-3V4H9zm3 7l-3 5 3 4 3-4z" fillRule="evenodd" />,
  colossus: <path d="M8 2h8v5h4l2 8h-4l-1-3v4l1 6h-5v-5h-2v5H6l1-6v-4l-1 3H2l2-8h4z" />,
  siegeback: <path d="M2 17l2-6 3 1 1-6 3 4 2-6 2 6 3-3v6l4 2-1 3h-2v3h-3v-3h-7v3H6v-3z" />,
  eclipse: (
    <path
      d="M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20zm2 3.500a7 7 0 1 1-5.500 12.400 7.500 7.500 0 0 0 5.500-12.400z"
      fillRule="evenodd"
    />
  ),
  flint: <path d="M13 1l7 9-5 13-9-4-2-9zm0 5l-5 5 2 6 5-2 1-5z" fillRule="evenodd" />,
  bark: (
    <>
      <path d="M12 2c6 0 9 4 9 10s-4 10-9 10-9-4-9-10 3-10 9-10z" {...line} />
      <path d="M12 7c3 0 4.500 2 4.500 5s-2 5-4.500 5-4.500-2-4.500-5M12 12h.1" {...line} />
    </>
  ),
  gale: <path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7a2 2 0 1 1-2 2" {...line} />,
  brook: (
    <path
      d="M2 7c3-3 5 3 8 0s5 3 8 0 3-1 4 0M2 12.500c3-3 5 3 8 0s5 3 8 0 3-1 4 0M2 18c3-3 5 3 8 0s5 3 8 0 3-1 4 0"
      {...line}
    />
  ),
  bell: (
    <path d="M12 2a2 2 0 0 1 2 2c3 1 4 4 4 7v4l3 3H3l3-3v-4c0-3 1-6 4-7a2 2 0 0 1 2-2zM9.500 19.500h5a2.500 2.500 0 0 1-5 0z" />
  ),
  lens: (
    <>
      <path d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0z" {...line} />
      <circle cx="12" cy="12" r="3.500" />
    </>
  ),
  flame: (
    <path
      d="M13 1c1 5 6 7 6 13a7 7 0 0 1-14 0c0-3 1-5 3-7 0 2 1 3 2 3 2-2 1-6 3-9zm-1 12c-2 2-3 3-3 5a3 3 0 0 0 6 0c0-2-2-3-3-5z"
      fillRule="evenodd"
    />
  ),
  drop: (
    <path
      d="M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13zM8.500 15a3.500 3.500 0 0 0 3.500 3.500v-1.800A1.700 1.700 0 0 1 10.300 15z"
      fillRule="evenodd"
    />
  ),
  leaf: (
    <path
      d="M21 3c0 11-4 17-12 17-1 0-2 0-3-.5L4 22l-1.500-1.500 3-3.500C2 8 10 3 21 3zM8 15.500C10 12 13 9 17 7c-5 1-9 4-11 8z"
      fillRule="evenodd"
    />
  ),
  mark: (
    <>
      <circle cx="12" cy="12" r="7" {...line} />
      <path d="M12 1v5M12 18v5M1 12h5M18 12h5" {...line} />
    </>
  ),
  high: <path d="M1 20L9 5l4 7 3-4 7 12z" />,
  wild: <path d="M4 2c0 5 2 8 5 9l1-2h4l1 2c3-1 5-4 5-9 3 6 1 11-4 13l-2 5-2 2-2-2-2-5C3 13 1 8 4 2z" />,
  mid: (
    <>
      <circle cx="12" cy="12" r="9.500" {...line} />
      <path d="M12 3l2.500 11h-5z" />
    </>
  ),
  low: <path d="M2 9c3-4 6 3 10 0s7 3 10 0v5c-3 3-6-3-10 0s-7-4-10 0zM2 17c3-3 6 3 10 0s7 3 10 0v4H2z" />,
  support: (
    <path d="M8 3a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zm8.500 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM1.500 20c0-5 2.500-8 6.500-8 3 0 5 1.500 6 4 .6-1.300 1.600-2.500 2.800-2.500 3 0 5.200 2.500 5.200 6.500z" />
  ),
  search: (
    <>
      <circle cx="10" cy="10" r="6.500" {...line} />
      <path d="M15 15l6 6" {...line} strokeWidth={2.6} />
    </>
  ),
  undo: <path d="M9 5L4 10l5 5M4.500 10H15a5 5 0 0 1 0 10h-3" {...line} />,
  close: <path d="M5 5l14 14M19 5L5 19" {...line} strokeWidth={2.4} />,
  plus: <path d="M12 4v16M4 12h16" {...line} strokeWidth={3.4} />,
  look: <path d="M12 2l3 7h-2v9h-2V9H9zM12 20.500h.1" {...line} fill="currentColor" />,
  danger: <path d="M12 2l11 19H1zm-1.300 6l.5 7h1.600l.5-7zm.1 8.500V19h2.400v-2.500z" fillRule="evenodd" />,
  coming: <path d="M3 12h13l-5-6h4l7 7-7 7h-4l5-6H3z" />,
  help: <path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" />,
  missing: (
    <path
      d="M7 8a5 5 0 1 1 7.500 4.300c-1.500.9-2.500 1.700-2.500 3.700M12 20.500h.1"
      {...line}
      strokeWidth={2.8}
    />
  ),
} satisfies Record<string, ReactNode>;

export type GlyphName = keyof typeof shapes;

export function Glyph({ name, size = 18 }: { name: GlyphName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {shapes[name]}
    </svg>
  );
}
