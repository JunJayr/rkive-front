'use client';

import type { ReactNode } from 'react';

/**
 * Data table shell: horizontally scrollable on small screens, consistent
 * header/row styling via the shared .rk-table classes.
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
    <div className="rk-scroll overflow-x-auto rounded-xl border border-brandBorder bg-white shadow-rk">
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
