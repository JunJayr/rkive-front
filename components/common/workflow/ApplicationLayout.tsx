import type { ReactNode } from 'react';
import { FiCheck, FiChevronDown, FiClock, FiPlus, FiRefreshCw, FiTrash2, FiUsers, FiX } from 'react-icons/fi';

export const card = 'rk-card p-4 sm:p-6';
export const heading = 'flex items-center gap-2.5 font-sans text-sm font-bold uppercase tracking-wide text-brandNavy before:h-4 before:w-1 before:rounded-full before:bg-brandGold';
export const disclosure = 'flex cursor-pointer list-none items-center justify-between gap-3 rounded focus-visible:outline-brandNavy [&::-webkit-details-marker]:hidden';
export const chevron = 'shrink-0 text-brandNavy transition-transform group-open:rotate-180';

export function Table({ title, columns, children }: { title: string; columns: string[]; children: ReactNode }) {
  return (
    <table aria-label={title} className="rk-table table-fixed [overflow-wrap:anywhere] max-sm:block max-sm:[&_tbody]:block max-sm:[&_td]:block max-sm:[&_td]:border-0 max-sm:[&_td]:px-0 max-sm:[&_td]:py-0.5 max-sm:[&_tr]:block max-sm:[&_tr]:border-b max-sm:[&_tr]:border-brandBorder max-sm:[&_tr]:py-2">
      <thead className="max-sm:sr-only">
        <tr>{columns.map(label => <th key={label} scope="col">{label}</th>)}</tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

export function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <td>
      <div className="max-sm:grid max-sm:grid-cols-[6rem_minmax(0,1fr)] max-sm:items-center max-sm:gap-2">
        <span aria-hidden className="text-xs font-medium text-mutedSlate sm:hidden">{label}</span>
        <div>{children}</div>
      </div>
    </td>
  );
}

export function Subheading({ children, icon }: { children: ReactNode; icon: ReactNode }) {
  return <h3 className="rk-panel-title mb-3 flex items-center gap-2 text-brandNavy">{icon}{children}</h3>;
}

export function Progress({ stages, completed, label: ariaLabel, issue }: {
  stages: string[]; completed: number; label: string; issue?: 'Declined' | 'Revision required';
}) {
  return (
    <ol aria-label={ariaLabel} className="my-5 flex flex-col sm:flex-row">
      {stages.map((label, index) => {
        const done = index < completed;
        const current = index === completed;
        return (
          <li key={label} aria-current={current ? 'step' : undefined}
            className="relative flex flex-1 items-center gap-3 pb-3 last:pb-0 sm:flex-col sm:gap-2 sm:pb-0 sm:text-center">
            {index < stages.length - 1 && (
              <span aria-hidden className={`absolute left-[15px] top-4 h-full w-0.5 sm:left-1/2 sm:h-0.5 sm:w-full ${done ? 'bg-brandGold' : 'bg-brandBorder'}`} />
            )}
            <span aria-hidden className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 ${
              current && issue ? (issue === 'Declined' ? 'border-danger bg-white text-danger' : 'border-warning bg-white text-[#7c4a08]') :
                done ? 'border-brandNavy bg-brandNavy text-white' : current
                ? 'border-brandGold bg-white ring-4 ring-brandGold/15' : 'border-brandBorder bg-white'
            }`}>
              {done ? <FiCheck strokeWidth={3} /> : current && issue ? (issue === 'Declined' ? <FiX /> : <FiRefreshCw />) : current && <span className="h-3 w-3 rounded-full bg-brandGold" />}
            </span>
            <span className={`text-xs font-semibold ${done || current ? 'text-brandNavy' : 'text-mutedSlate'}`}>
              {label}{current && issue && <span className="block">{issue}</span>}<span className="sr-only">{done ? ', completed' : current ? ', current' : ', upcoming'}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export type SubmissionEvent = {
  attempt: number; title: string; time?: string | null; detail?: ReactNode; signature?: ReactNode;
};

export function SubmissionHistory({ events }: { events: SubmissionEvent[] }) {
  if (!events.length) return null;
  return (
    <details className="group mt-3 border-t border-brandBorder pt-2">
      <summary className={`${disclosure} py-1.5 text-[13px] font-semibold text-brandNavy`}>
        <span className="flex items-center gap-2"><FiClock aria-hidden /> Submission History</span>
        <FiChevronDown aria-hidden className={chevron} />
      </summary>
      <ol className="ml-2 mt-3 border-l border-brandBorder pl-5 text-xs">
        {events.map(({ attempt, time, title, detail, signature }, index) => (
          <li key={`${time}-${index}`} className="relative break-words pb-4 last:pb-0">
            <span aria-hidden className="absolute -left-[25px] top-1 h-2 w-2 rounded-full bg-brandGold" />
            <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
              <strong className="text-brandNavy">Attempt {attempt} · <span className="capitalize">{title}</span></strong>
              {time && <time dateTime={time} className="text-mutedSlate">{new Date(time).toLocaleString()}</time>}
            </div>
            {detail && <p className="mt-1 text-mutedSlate">{detail}</p>}
            {signature}
          </li>
        ))}
      </ol>
    </details>
  );
}

type Person = { id: number; name: string; email: string };

export function TeamTable({ people, lead, leadIndex }: { people: Person[]; lead: string; leadIndex: number }) {
  return (
    <Table title="Research proponents" columns={['Name', 'Email']}>
      {people.map((person, index) => (
        <tr key={person.id}>
          <Cell label="Name">
            <strong>{person.name}</strong>
            {lead && index === Math.max(0, leadIndex) && <span className="rk-badge rk-badge--gold ml-2">Lead</span>}
          </Cell>
          <Cell label="Email">{person.email || '—'}</Cell>
        </tr>
      ))}
    </Table>
  );
}

export function TeamEditor({ proponents, busy, changeProponent, addProponent, removeProponent, title }: {
  proponents: Person[]; busy: boolean; title: string;
  changeProponent: (id: number, field: 'name' | 'email', value: string) => void;
  addProponent: () => void; removeProponent: (id: number) => void;
}) {
  return (
    <section>
      <Subheading icon={<FiUsers aria-hidden />}>{title}</Subheading>
      <div className="space-y-3">
        {proponents.map((row, index) => (
          <div key={row.id} className="flex items-end gap-2">
            <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={`name-${row.id}`} className="rk-label">Proponent {index + 1}</label>
                <input id={`name-${row.id}`} value={row.name} onChange={e => changeProponent(row.id, 'name', e.target.value)}
                  disabled={busy} placeholder="Full name" className="rk-input" />
              </div>
              <div>
                <label htmlFor={`email-${row.id}`} className="rk-label">Email (optional)<span className="sr-only"> for proponent {index + 1}</span></label>
                <input id={`email-${row.id}`} value={row.email} onChange={e => changeProponent(row.id, 'email', e.target.value)}
                  disabled={busy} placeholder="name@example.com" className="rk-input" />
              </div>
            </div>
            {proponents.length > 1 && (
              <button type="button" onClick={() => removeProponent(row.id)} aria-label={`Remove proponent ${index + 1}`}
                className="rounded-lg p-3 text-danger hover:bg-danger/10" disabled={busy}><FiTrash2 aria-hidden /></button>
            )}
          </div>
        ))}
      </div>
      <button type="button" onClick={addProponent} disabled={busy} className="rk-btn-secondary rk-btn-sm mt-3">
        <FiPlus aria-hidden /> Add Proponent
      </button>
    </section>
  );
}
