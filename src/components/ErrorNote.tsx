import type { ReactNode } from 'react';
import { WarningIcon } from './icons';

/** An error message: dark amber text in a pale box with an icon, so it never looks like a stress mark (which is red). */
export default function ErrorNote({ children }: { children: ReactNode }): ReactNode {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg bg-error-soft p-3 text-error">
      <WarningIcon />
      <span>{children}</span>
    </p>
  );
}
