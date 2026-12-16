import type { ReactNode } from 'react';

/** Tooltip explicativo (CSS puro, aparece ao passar o mouse ou focar com o teclado). */
export function Tip({ text, children, side = 'bottom' }: { text: ReactNode; children: ReactNode; side?: 'bottom' | 'left' | 'top' }) {
  return (
    <span className={`tip tip-${side}`} tabIndex={-1}>
      {children}
      <span role="tooltip" className="tip-bubble">
        {text}
      </span>
    </span>
  );
}
