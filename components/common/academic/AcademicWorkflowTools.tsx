'use client';

import { useState, type ReactNode } from 'react';
import {
  FiClipboard,
  FiList,
} from 'react-icons/fi';

import { ActionSpinner, Notice, StatusBadge } from '@/components/common/Feedback';
import {
  useGetRevisionItemsQuery,
  useGetRubricsQuery,
  useActOnRevisionItemMutation,
  useCreateRubricMutation,
} from '@/redux/features/authApiSlice';

type NoticeState = { tone: 'success' | 'error'; text: string } | null;

function messageOf(error: unknown): string {
  const data = (error as { data?: unknown })?.data;
  if (data && typeof data === 'object') {
    const value = data as { error?: string; errors?: string[] };
    if (typeof value.error === 'string') return value.error;
    if (Array.isArray(value.errors)) return value.errors.join(' ');
  }
  if (typeof data === 'string') return data;
  return 'Something went wrong. Please try again.';
}

function ToolCard({ title, icon, children, inline }: { title: string; icon: ReactNode; children: ReactNode; inline?: boolean }) {
  return (
    <section className={inline ? 'mt-3' : 'rk-card p-5'}>
      <h4 className="flex items-center gap-2 font-sans text-sm font-bold text-ink">{icon}{title}</h4>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Panel / Adviser tools                                                       */
/* -------------------------------------------------------------------------- */

export function RevisionVerificationCard({ applicationID }: { applicationID: number }) {
  const { data: items = [], isLoading, refetch } = useGetRevisionItemsQuery(applicationID);
  const [act, { isLoading: saving }] = useActOnRevisionItemMutation();
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState<NoticeState>(null);

  const verify = async (itemID: number) => {
    setNotice(null);
    try {
      await act({ applicationID, itemID, action: 'verify', note: notes[itemID] || '' }).unwrap();
      setNotice({ tone: 'success', text: 'Revision verified.' });
      await refetch();
    } catch (error) {
      setNotice({ tone: 'error', text: messageOf(error) });
    }
  };

  if (isLoading) return <ToolCard inline title="Revision verification" icon={<FiClipboard />}><ActionSpinner label="Loading revisions" /></ToolCard>;

  return (
    <ToolCard inline title="Revision verification" icon={<FiClipboard />}>
      {!items.length ? (
        <p className="text-xs text-mutedSlate">No revision items have been recorded for this application.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.item_id} className="rounded-xl border border-brandBorder bg-brandSurface/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink">{item.requirement}</p>
                <StatusBadge status={item.panel_verified ? 'approved' : item.student_addressed ? 'submitted' : 'pending'} />
              </div>
              <p className="mt-1 text-xs text-mutedSlate">Student: {item.student_note || (item.student_addressed ? 'Addressed' : 'Not yet addressed')}</p>
              {item.panel_verified ? (
                <p className="mt-1 text-xs text-[#0c5c3f]">Verified: {item.panel_note || 'Confirmed'}</p>
              ) : (
                <div className="mt-2 space-y-2">
                  <input
                    aria-label={`Verification note for ${item.requirement}`}
                    value={notes[item.item_id] ?? ''}
                    onChange={(event) => setNotes((prev) => ({ ...prev, [item.item_id]: event.target.value }))}
                    placeholder="Verification note"
                    className="rk-input"
                    disabled={!item.student_addressed}
                  />
                  <button
                    type="button"
                    onClick={() => void verify(item.item_id)}
                    disabled={saving || !item.student_addressed}
                    className="rk-btn-primary disabled:opacity-50"
                  >
                    Verify revision
                  </button>
                  {!item.student_addressed ? <p className="text-xs text-mutedSlate">Available after the student marks this item addressed.</p> : null}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {notice ? <Notice tone={notice.tone} title="Revision" message={notice.text} /> : null}
    </ToolCard>
  );
}

/**
 * Student revision-item responses for one application. Rendered on the
 * defense application form (not the dashboard) so students can mark items
 * addressed for panel verification in context.
 */
export function ApplicationRevisionItemsCard({ applicationID, inline }: { applicationID: number; inline?: boolean }) {
  const { data: items = [], isLoading, refetch } = useGetRevisionItemsQuery(applicationID);
  const [act, { isLoading: saving }] = useActOnRevisionItemMutation();
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState<NoticeState>(null);

  const markAddressed = async (itemID: number) => {
    setNotice(null);
    try {
      await act({ applicationID, itemID, action: 'addressed', note: notes[itemID] || '' }).unwrap();
      setNotice({ tone: 'success', text: 'Revision marked addressed. Awaiting panel verification.' });
      await refetch();
    } catch (error) {
      setNotice({ tone: 'error', text: messageOf(error) });
    }
  };

  if (inline && !items.length) return null;
  return (
    <ToolCard title="Revision items" icon={<FiClipboard />} inline={inline}>
      {isLoading ? <ActionSpinner label="Loading revisions" /> : items.length === 0 ? (
        <p className="text-xs text-mutedSlate">No revision items for this application.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.item_id} className="rounded-xl border border-brandBorder bg-brandSurface/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink">{item.requirement}</p>
                <StatusBadge status={item.panel_verified ? 'approved' : item.student_addressed ? 'submitted' : 'pending'} />
              </div>
              {item.panel_verified ? (
                <p className="mt-1 text-xs text-[#0c5c3f]">Verified by panel: {item.panel_note || 'Confirmed'}</p>
              ) : (
                <div className="mt-2 space-y-2">
                  <input aria-label={`Response for ${item.requirement}`} value={notes[item.item_id] ?? ''} onChange={(event) => setNotes((prev) => ({ ...prev, [item.item_id]: event.target.value }))} placeholder="How you addressed this" className="rk-input" />
                  <button type="button" onClick={() => void markAddressed(item.item_id)} disabled={saving || item.student_addressed} className="rk-btn-primary disabled:opacity-50">
                    {item.student_addressed ? 'Addressed' : 'Mark addressed'}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {notice ? <Notice tone={notice.tone} title="Revisions" message={notice.text} /> : null}
    </ToolCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Department Head and academic admin tools                                    */
/* -------------------------------------------------------------------------- */

export function RubricManagementCard() {
  const { data: rubrics = [], isLoading, refetch } = useGetRubricsQuery();
  const [create, { isLoading: saving }] = useCreateRubricMutation();
  const [form, setForm] = useState({ name: '', version: '', description: '', criteria: 'Methodology,50\nContribution,50' });
  const [notice, setNotice] = useState<NoticeState>(null);

  const submit = async () => {
    setNotice(null);
    try {
      const criteria = form.criteria.split('\n').map((line) => {
        const [name, max] = line.split(',').map((part) => part.trim());
        return { name, max_score: Number(max) || 50 };
      }).filter((item) => item.name);
      await create({ name: form.name, version: form.version, description: form.description, criteria }).unwrap();
      setNotice({ tone: 'success', text: 'Rubric published.' });
      setForm({ name: '', version: '', description: '', criteria: 'Methodology,50\nContribution,50' });
      await refetch();
    } catch (error) {
      setNotice({ tone: 'error', text: messageOf(error) });
    }
  };

  return (
    <ToolCard title="CITC scoring rubrics" icon={<FiList />}>
      <input aria-label="Rubric name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Rubric name" className="rk-input" />
      <div className="grid gap-3 sm:grid-cols-2">
        <input aria-label="Version" value={form.version} onChange={(event) => setForm({ ...form, version: event.target.value })} placeholder="Version (e.g. 1.0)" className="rk-input" />
        <input aria-label="Description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Description" className="rk-input" />
      </div>
      <label className="block text-xs font-semibold text-mutedSlate">
        Criteria (one per line: name, max score)
        <textarea aria-label="Rubric criteria" value={form.criteria} onChange={(event) => setForm({ ...form, criteria: event.target.value })} rows={4} className="mt-1 rk-input" />
      </label>
      <button type="button" onClick={() => void submit()} disabled={saving || !form.name} className="rk-btn-primary disabled:opacity-50">
        {saving ? <ActionSpinner label="Publishing" /> : 'Publish rubric'}
      </button>
      <div className="border-t border-brandBorder pt-3">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-mutedSlate">Published rubrics</p>
        {isLoading ? <ActionSpinner label="Loading rubrics" /> : rubrics.length === 0 ? (
          <p className="text-xs text-mutedSlate">No rubrics published yet.</p>
        ) : (
          <ul className="space-y-2">
            {rubrics.map((rubric) => (
              <li key={rubric.rubric_id} className="flex items-center justify-between gap-2 rounded-lg bg-brandSurface px-3 py-2 text-xs">
                <span className="font-semibold text-ink">{rubric.name} · v{rubric.version}</span>
                <StatusBadge status={rubric.is_active ? 'active' : 'inactive'} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {notice ? <Notice tone={notice.tone} title="Rubric" message={notice.text} /> : null}
    </ToolCard>
  );
}
