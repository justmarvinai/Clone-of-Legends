import { useEffect, useState } from 'react';
import { useSettings } from './settings.ts';

/** Size of the interface for a window: 1 at 1920 × 1080. Small windows get a bit more than their share. */
export function interfaceScale(width: number, height: number, own: number): number {
  const fit = Math.min(width / 1920, height / 1080);
  return Math.min(1.5, Math.max(0.6, 0.25 + 0.75 * fit)) * own;
}

export function useInterfaceScale(): number {
  const own = useSettings((state) => state.hudScale);
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  useEffect(() => {
    const measure = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  return interfaceScale(size.width, size.height, own);
}
