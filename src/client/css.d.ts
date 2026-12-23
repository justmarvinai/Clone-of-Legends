import 'react';

declare module 'react' {
  interface CSSProperties {
    /** Variables that a component hands to its style sheet. */
    [name: `--${string}`]: string | number | undefined;
  }
}
