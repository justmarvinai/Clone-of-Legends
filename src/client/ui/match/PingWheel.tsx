import { useEffect, useState } from 'react';
import type { PingKind } from '../../../sim/core/commands.ts';
import { useHud } from '../../game/hud.ts';
import { PING_WHEEL, pingFor } from '../../input/pings.ts';
import { Glyph } from '../glyphs.tsx';
import { text } from '../text.ts';
import css from './PingWheel.module.css';

const KINDS: readonly PingKind[] = ['look', ...PING_WHEEL];

/** Opens under the mouse. Pulling the mouse to a side picks the kind, letting go sends it. */
export function PingWheel() {
  const wheel = useHud((state) => state.wheel);
  const [kind, setKind] = useState<PingKind>('look');
  useEffect(() => {
    if (!wheel) return;
    setKind('look');
    const follow = (event: PointerEvent) =>
      setKind(pingFor(event.clientX - wheel.x, event.clientY - wheel.y));
    window.addEventListener('pointermove', follow);
    return () => window.removeEventListener('pointermove', follow);
  }, [wheel]);
  if (!wheel) return null;
  return (
    <div className={css.wheel} style={{ left: wheel.x, top: wheel.y }}>
      {KINDS.map((option) => (
        <span key={option} data-kind={option} data-on={kind === option || undefined}>
          <Glyph name={option} size={option === 'look' ? 20 : 26} />
        </span>
      ))}
      <b data-kind={kind}>{text.pings[kind]}</b>
    </div>
  );
}
