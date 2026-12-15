'use client';

import type { ReactNode } from 'react';

/**
 * Standard content panel: white surface, hairline border, consistent
 * header (title + optional description + actions) and padding.
 * Use instead of ad-hoc `rounded-2xl border bg-white p-6 shadow-sm`.
 */
export default function Panel({
  id,
  title,
  description,
  actions,
  children,
  padded = true,
  className = '',
  ariaLabel,
}: {
  id?: string;
  title?: ReactNode;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  padded?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <section id={id} aria-label={ariaLabel} className={`rk-card ${className}`}>
      {(title || description || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-brandBorder px-5 py-4 sm:px-6">
          <div className="min-w-0">
            {title ? <h2 className="rk-panel-title font-sans">{title}</h2> : null}
            {description ? <p className="mt-0.5 text-xs leading-5 text-mutedSlate">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      )}
      <div className={padded ? 'px-5 py-5 sm:px-6' : ''}>{children}</div>
    </section>
  );
}
