'use client';

import { Check, Lock } from 'lucide-react';

export interface StageStep {
  key: string;
  label: string;
  state: 'done' | 'current' | 'upcoming' | 'locked' | 'returned';
  statusLabel?: string;
}

/**
 * Linear workflow stepper shared by the student dashboard and approval
 * views. Horizontal on desktop, vertical on mobile. State is always paired
 * with a text label — never conveyed by colour alone.
 */
export default function StageStepper({
  steps,
  ariaLabel = 'Workflow progress',
}: {
  steps: StageStep[];
  ariaLabel?: string;
}) {
  if (!steps.length) return null;

  const reachedIndex = steps.reduce(
    (acc, step, index) => (step.state === 'done' || step.state === 'current' ? index : acc),
    -1,
  );
  const progressPct = steps.length > 1 && reachedIndex > 0
    ? (reachedIndex / (steps.length - 1)) * 100
    : 0;

  return (
    <div className="relative" aria-label={ariaLabel}>
      <div
        aria-hidden="true"
        className="absolute bottom-5 left-[18px] top-5 w-px bg-brandBorder sm:bottom-auto sm:left-[8%] sm:right-[8%] sm:top-[18px] sm:h-px sm:w-auto"
      />
      {progressPct > 0 ? (
        <div
          aria-hidden="true"
          className="absolute left-[8%] right-[8%] top-[18px] hidden h-px sm:block"
        >
          <div
            className="h-full bg-brandGold transition-[width] duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      ) : null}
      <ol className="relative flex flex-col gap-4 sm:flex-row sm:gap-0">
        {steps.map((step) => (
          <li
            key={step.key}
            className="flex items-center gap-3 sm:min-w-0 sm:flex-1 sm:flex-col sm:items-center sm:px-1 sm:text-center"
            aria-current={step.state === 'current' ? 'step' : undefined}
          >
            <span
              aria-hidden="true"
              className={`z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 shadow-rk ${
                step.state === 'done'
                  ? 'border-success bg-success text-white'
                  : step.state === 'current'
                    ? 'border-brandGold bg-brandNavy text-white ring-4 ring-brandGold/25'
                    : step.state === 'returned'
                      ? 'border-danger bg-danger text-white'
                      : 'border-brandBorder bg-white text-mutedSlate'
              }`}
            >
              {step.state === 'done' ? (
                <Check size={15} strokeWidth={3} />
              ) : step.state === 'locked' ? (
                <Lock size={13} />
              ) : step.state === 'current' ? (
                <span className="h-2 w-2 rounded-full bg-brandGold" />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-current opacity-50" />
              )}
            </span>
            <span className="min-w-0 sm:mt-2">
              <span className="block text-xs font-bold leading-tight text-ink">{step.label}</span>
              {step.statusLabel ? (
                <span className="mt-0.5 block text-[11px] capitalize leading-tight text-mutedSlate">
                  {step.statusLabel}
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
