import { type ReactNode, useId, useState } from 'react';
import css from './panel.module.css';
import { text } from './text.ts';

export function Fact({ name, value }: { name: string; value: string }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export function Toggle({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <div className={css.row}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="checkbox" checked={on} onChange={(event) => onChange(event.target.checked)} />
    </div>
  );
}

export function Slider({
  label,
  value,
  min = 0,
  max = 1,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className={css.row}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={0.05}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

/** A few answers next to or below each other, exactly one of them is chosen. */
export function Choice<T extends string>({
  label,
  options,
  value,
  row,
  onChange,
}: {
  label: ReactNode;
  options: readonly (readonly [T, string])[];
  value: T;
  row?: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className={css.choice} data-row={row || undefined}>
      <legend>{label}</legend>
      {options.map(([option, name]) => (
        <button key={option} type="button" aria-pressed={value === option} onClick={() => onChange(option)}>
          {name}
        </button>
      ))}
    </fieldset>
  );
}

export function CopyButton({ read }: { read: () => string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(read());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button type="button" className={css.button} onClick={copy}>
      {copied ? text.perf.copied : text.perf.copy}
    </button>
  );
}
