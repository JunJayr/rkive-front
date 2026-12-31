'use client';

import { useState } from 'react';
import { CalendarRange, Pencil } from 'lucide-react';
import { toast } from 'react-toastify';
import Sidebar from '@/components/common/admin/Sidebar';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import { workflowErrorText } from '@/components/common/workflow/errors';
import { useGetPeriodsQuery, useSavePeriodMutation, type AcademicPeriod } from '@/redux/features/authApiSlice';

const formatDate = (value: string) => new Date(`${value}T12:00`).toLocaleDateString('en-US', { dateStyle: 'medium' });

export default function AcademicYears() {
  const { currentData: terms = [], isLoading, isError, refetch } = useGetPeriodsQuery(undefined, { refetchOnMountOrArgChange: true });
  const [save, result] = useSavePeriodMutation();
  const [editing, setEditing] = useState<AcademicPeriod>();
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const years = Array.from(new Set(terms.map(t => t.year)));
  const current = terms.find(t => t.current);
  function edit(term?: AcademicPeriod) {
    result.reset();
    setEditing(term);
    if (term) setYear(String(term.year));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  return <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin">
    <header className="mb-6">
      <h1 className="rk-page-title">Academic Years</h1>
      <p className="mt-1 text-sm text-mutedSlate">Define semesters for staff calendars and research reports. Dates include both the first and last day.</p>
    </header>
    <section className="rk-card mb-6 space-y-4 p-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-brandNavy"><CalendarRange size={19} />{editing ? 'Edit semester' : 'Add semester'}</h2>
        {!isLoading && !isError && <span className="rounded-lg bg-brandSurface px-3 py-2 text-xs font-semibold text-brandNavy">
          {current ? `Current: ${current.year}–${current.year + 1} · ${current.semester}` : 'No semester covers today'}
        </span>}
      </div>
      <form key={editing?.id ?? 'new'} className="space-y-4" onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        if (editing && !window.confirm('Update this semester? Reports will use the revised dates. Original records will stay unchanged.')) return;
        try {
          await save({ id: editing?.id, year: Number(year), semester: String(data.get('semester')),
            start: String(data.get('start')), end: String(data.get('end')) }).unwrap();
          form.reset();
          setEditing(undefined);
          toast.success('Semester saved.');
        } catch { /* The form displays the API validation message. */ }
      }}>
        <fieldset disabled={result.isLoading} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label><span className="rk-label">Starting year{year.length === 4 ? ` · ${year}–${Number(year)+1}` : ''}</span>
            <input className="rk-input" type="number" min="1900" max="9998" required value={year} onChange={e => setYear(e.target.value)} /></label>
          <label><span className="rk-label">Semester</span>
            <input className="rk-input" required maxLength={60} list="terms" name="semester" defaultValue={editing?.semester} placeholder="First semester" />
            <datalist id="terms">{['First semester', 'Second semester', 'Summer'].map(name => <option key={name} value={name} />)}</datalist>
          </label>
          <label><span className="rk-label">Start date</span><input className="rk-input" required type="date" name="start" defaultValue={editing?.start} /></label>
          <label><span className="rk-label">End date</span><input className="rk-input" required type="date" name="end" defaultValue={editing?.end} /></label>
        </fieldset>
        {result.isError && <p className="text-danger" role="alert">{workflowErrorText(result.error)}</p>}
        <div className="flex flex-wrap gap-2">
          <button className="rk-btn-primary" disabled={result.isLoading}>{editing ? 'Save changes' : 'Add semester'}</button>
          {editing && <button type="button" className="rk-btn-secondary" onClick={() => edit()}>Cancel</button>}
        </div>
      </form>
      <p className="text-xs text-mutedSlate">The current semester follows today’s date. Year filters include configured semesters only. Records outside these dates remain available under All periods.</p>
    </section>
    {isError ? <button className="rk-link" onClick={() => refetch()}>Retry loading semesters</button>
      : !terms.length ? <p className="rk-card p-5 text-sm text-mutedSlate">{isLoading ? 'Loading semesters…' : 'Add a semester to enable academic year filters across staff workspaces.'}</p>
      : years.map(y => <section key={y} className="rk-card mb-4 divide-y divide-brandBorder overflow-hidden text-sm">
        <h2 className="border-l-4 border-brandGold bg-brandSurface px-5 py-3 font-bold text-brandNavy">AY {y}–{y+1}</h2>
        {terms.filter(t => t.year === y).reverse().map(t => <div key={t.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
          <strong className="min-w-0 flex-1 basis-44 break-words text-brandNavy">{t.semester}{t.current && <span className="ml-2 text-xs text-emerald-700">Current</span>}</strong>
          <span className="text-mutedSlate">{formatDate(t.start)} – {formatDate(t.end)}</span>
          <button className="rk-btn-secondary" disabled={result.isLoading} onClick={() => edit(t)}><Pencil size={14} />Edit</button>
        </div>)}
      </section>)}
  </DashboardShell>;
}
