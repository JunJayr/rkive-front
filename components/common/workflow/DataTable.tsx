'use client';

import type { ReactNode } from 'react';

/**
 * Reference-style data table shell: horizontally scrollable on small
 * screens (components must have a min-width handled by `min-w` on the table),
 * consistent header/row styling via the shared .rk-table classes.
 */
export default function DataTable({
  headers,
  children,
  empty,
  caption,
}: {
  headers: string[];
  children: ReactNode;
  empty?: ReactNode;
  caption?: string;
}) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-brandBorder bg-white shadow-sm">
      <table className="rk-table min-w-[640px]" aria-label={caption}>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {empty}
    </div>
  );
}
