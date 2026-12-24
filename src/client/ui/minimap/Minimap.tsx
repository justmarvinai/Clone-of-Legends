import { type PointerEvent, useEffect, useRef } from 'react';
import { content } from '../../../content/index.ts';
import { MATCH_MAP } from '../../app/launch.ts';
import { useMatch } from '../../game/match.ts';
import type { Session } from '../../game/session.ts';
import css from './Minimap.module.css';
import { MinimapPainter } from './painter.ts';

const MAP = content.maps.find(({ id }) => id === MATCH_MAP)!;
/** Milliseconds between two pictures. The camera frame has to feel attached, nothing here has to be smoother. */
const INTERVAL = 30;

/** The whole map in the corner. Left button looks there, right button walks there. */
export function Minimap({ session }: { session: Session }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const looking = useRef(false);

  useEffect(() => {
    const canvas = ref.current!;
    const painter = new MinimapPainter(canvas, MAP);
    let width = 0;
    const measure = () => {
      const next = Math.round(canvas.getBoundingClientRect().width * window.devicePixelRatio);
      if (next === width) return;
      width = next;
      painter.resize(width, width / canvas.clientWidth);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    window.addEventListener('resize', measure);
    let raf = 0;
    let last = 0;
    const frame = (at: number) => {
      raf = requestAnimationFrame(frame);
      if (at - last < INTERVAL) return;
      last = at;
      const { view, pings, player, team } = useMatch.getState();
      if (!view) return;
      measure();
      painter.draw({ view, pings, player, team, ...session.minimap() });
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', measure);
      session.pointOnMap(null);
      session.lookBack();
    };
  }, [session]);

  const placeOf = ({ clientX, clientY }: PointerEvent) => {
    const { left, top, width, height } = ref.current!.getBoundingClientRect();
    const share = (value: number) => Math.min(0.5, Math.max(-0.5, value - 0.5));
    return {
      x: share((clientX - left) / width) * MAP.width,
      y: -share((clientY - top) / height) * MAP.height,
    };
  };
  const stop = () => {
    looking.current = false;
    session.lookBack();
  };

  return (
    <canvas
      ref={ref}
      className={css.map}
      data-testid="minimap"
      onPointerMove={(event) => {
        const place = placeOf(event);
        session.pointOnMap(place);
        if (looking.current) session.look(place.x, place.y);
      }}
      onPointerDown={(event) => {
        const place = placeOf(event);
        session.pointOnMap(place);
        event.currentTarget.setPointerCapture(event.pointerId);
        // A running aim or a ping comes first.
        if (event.button !== 0 || event.altKey || session.confirmOnMap()) return;
        looking.current = true;
        session.look(place.x, place.y);
      }}
      onPointerUp={(event) => event.button === 0 && stop()}
      onLostPointerCapture={stop}
      onPointerLeave={() => session.pointOnMap(null)}
    />
  );
}
