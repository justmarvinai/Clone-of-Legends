import type { ReactNode } from 'react';

const line = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.4,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** Own symbols, one per ability. */
const shapes: Record<string, ReactNode> = {
  'juno.ricochet': (
    <>
      <path {...line} d="M5 29 18 16" strokeDasharray="1 5" />
      <circle cx="19" cy="15" r="3.4" fill="currentColor" />
      <path {...line} d="m21 17 10 10M31 20v7h-7" />
      <path {...line} d="M15 9 13 5M21 8l1-4M25 12l4-2" />
    </>
  ),
  'juno.censer': (
    <>
      <path {...line} d="M11 23h14l-3 7h-8zM18 23v-4" />
      <path {...line} d="M18 19c-7-3-5-8-1-9 3-1 3-4 0-5M23 17c5-3 5-6 2-9" />
    </>
  ),
  'juno.recoil': (
    <>
      <path {...line} d="M22 18H6M11 12l-6 6 6 6" />
      <path d="m24 18 9-8-3 7 4 1-4 1 3 7z" fill="currentColor" />
    </>
  ),
  'juno.canonize': (
    <>
      <circle {...line} cx="18" cy="12" r="7" />
      <path {...line} d="M3 24h30M18 5V2M25 12h3M8 12h3" />
      <path d="m27 19 7 5-7 5z" fill="currentColor" />
      <path {...line} d="M6 30h16" strokeDasharray="1 5" />
    </>
  ),
  'talisman.blink': (
    <>
      <path {...line} strokeDasharray="2 4" d="M10 28a7 7 0 1 1 1-13" />
      <path {...line} d="M15 19 25 9M18 8h8v8" />
      <path d="m27 21 1.6 4.4L33 27l-4.4 1.6L27 33l-1.6-4.4L21 27l4.4-1.6z" fill="currentColor" />
    </>
  ),
  vigil: (
    <>
      <path {...line} d="M4 19c5-8 23-8 28 0-5 8-23 8-28 0z" />
      <path d="M18 12c4 4 4 6 3 9a3.4 3.4 0 0 1-6 0c-1-3 2-4 3-9z" fill="currentColor" />
    </>
  ),
};

export function Icon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true">
      {shapes[name]}
    </svg>
  );
}
