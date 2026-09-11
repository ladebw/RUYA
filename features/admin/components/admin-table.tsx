import type { ReactNode } from 'react';

/**
 * Shared table primitives for the admin panel.
 *
 * Admin tables are desktop-first, so every one of them is wrapped in an
 * `overflow-x-auto` container and given a minimum width instead of letting the
 * page scroll horizontally on a 360px phone.
 */
export function Th({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <th
      scope="col"
      className={`px-4 py-3 text-start text-micro font-medium uppercase tracking-[0.09em] text-subtle ${
        className ?? ''
      }`}
    >
      {children}
    </th>
  );
}

export function Td({ children, className }: { children: ReactNode; className?: string }) {
  return <td className={`px-4 py-3 align-middle text-small ${className ?? ''}`}>{children}</td>;
}

export function TableShell({
  caption,
  minWidth = '48rem',
  children,
}: {
  caption: string;
  minWidth?: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse" style={{ minWidth }}>
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}
