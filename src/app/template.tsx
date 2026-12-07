import type { ReactNode } from 'react';

// App Router template remounts on every navigation, providing a consistent page entrance.
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-enter flex min-h-full flex-1 flex-col">{children}</div>;
}
