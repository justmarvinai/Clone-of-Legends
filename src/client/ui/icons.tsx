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
  'brannoch.toll': (
    <>
      <path {...line} d="M9 26c3-3 2-14 9-14s6 11 9 14zM18 12V8" />
      <circle cx="18" cy="29" r="2.4" fill="currentColor" />
      <path {...line} d="M5 12c-2 4-2 8 0 12M31 12c2 4 2 8 0 12" />
    </>
  ),
  'brannoch.gate': (
    <>
      <path {...line} d="M7 31V9M29 31V9M7 14h22M7 25h22M14 14v11M22 14v11" />
      <path d="m7 4 3 5H4zM29 4l3 5h-6z" fill="currentColor" />
    </>
  ),
  'brannoch.brace': (
    <>
      <path {...line} d="M11 5h14v26H11zM11 14h14M11 22h14" />
      <path {...line} d="M4 11h3M3 18h4M4 25h3" />
      <circle cx="21" cy="18" r="1.8" fill="currentColor" />
    </>
  ),
  'brannoch.charge': (
    <>
      <path d="M12 9 27 18 12 27z" fill="currentColor" />
      <path {...line} d="M22 9c4-1 7-3 9-6M22 27c4 1 7 3 9 6M4 13h4M3 18h5M4 23h4" />
    </>
  ),
  'brannoch.vice': (
    <>
      <path {...line} d="M5 5v26M12 5v26M5 11h7M5 25h7M31 5v26M24 5v26M31 11h-7M31 25h-7" />
      <path d="m18 13 3 5-3 5-3-5z" fill="currentColor" />
    </>
  ),
  'talisman.blink': (
    <>
      <path {...line} strokeDasharray="2 4" d="M10 28a7 7 0 1 1 1-13" />
      <path {...line} d="M15 19 25 9M18 8h8v8" />
      <path d="m27 21 1.6 4.4L33 27l-4.4 1.6L27 33l-1.6-4.4L21 27l4.4-1.6z" fill="currentColor" />
    </>
  ),
  'juno.vigil': (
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
