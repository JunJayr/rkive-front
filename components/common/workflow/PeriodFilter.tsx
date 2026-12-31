'use client';

import { useGetPeriodsQuery } from '@/redux/features/authApiSlice';

export default function PeriodFilter({ value, change }: { value: string; change: (value: string) => void }) {
  const { currentData: terms = [], isError, refetch } = useGetPeriodsQuery(undefined, { refetchOnMountOrArgChange: true });
  const years = Array.from(new Set(terms.map(t => t.year)));
  if (isError) return <button type="button" className="rk-link text-sm" onClick={() => refetch()}>Retry academic periods</button>;
  if (!terms.length && !value) return null;
  return <select className="rk-input !w-auto max-w-full sm:!max-w-72" aria-label="Academic year or semester"
    value={value} onChange={e => change(e.target.value)}>
    <option value="">All periods</option>
    {years.map(year => <optgroup key={year} label={`AY ${year}–${year + 1}`}>
      <option value={`year:${year}`}>{year}–{year + 1} · All semesters</option>
      {terms.filter(t => t.year === year).map(t => <option value={`term:${t.id}`} key={t.id}>
        {year}–{year + 1} · {t.semester}{t.current ? ' (current)' : ''}
      </option>)}
    </optgroup>)}
  </select>;
}
