'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { BookOpen, Download, Eye, FileText } from 'lucide-react';
import { StatusBadge } from '@/components/common/Feedback';
import {
  useLazyGetReviewDocumentQuery, useLazyGetSignedFormQuery,
  type ApprovalRecord, type PanelAssignment, type PanelNomination, type Proponent, type WorkflowApplication,
} from '@/redux/features/authApiSlice';
import { Section, useReviewSummary } from './ReviewDrawer';
import { ScheduleActions, scheduleSummary } from './DefenseScheduleFields';
import { formatDateTime, workflowErrorText } from './errors';

export function Submission({ title, department, adviser, date, children, profile }: {
  title: string; department: string; adviser?: string; date?: string | null; children?: ReactNode; profile?: boolean;
}) {
  const review = useReviewSummary();
  const label = review.role || review.stage || review.category;
  const hasBadges = Boolean(review.status || review.personal);
  const initials = title.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?';
  return <section className="rounded-xl border border-brandBorder p-4 text-sm text-slate-600">
    <div className="flex flex-wrap items-center gap-2">
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-brandNavy text-sm font-bold text-white">
        {profile ? initials : <BookOpen size={19} className="text-brandGold" />}
      </span>
      {label && <span className="mr-auto rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-brandNavy">{label}</span>}
    </div>
    <h3 className="mt-3 text-lg font-semibold leading-snug text-brandNavy">{title}</h3>
    {department && <p className="mt-1 text-mutedSlate">{department}</p>}
    {hasBadges && <div className="mt-3 flex flex-wrap items-center gap-2">
      {review.status && <StatusBadge status={review.status} label={`Overall: ${review.status.replaceAll('_', ' ')}`} />}
      {review.personal && <StatusBadge status={review.outcome} label={`You: ${review.personal}`} />}
    </div>}
    <dl className="mt-3 grid gap-3 empty:hidden sm:grid-cols-2">
      {[['Assigned adviser', adviser], ['Submitted', date && formatDateTime(date)]]
        .map(([label, value]) => value ? <div key={label}><dt className="text-xs text-mutedSlate">{label}</dt>
          <dd className="mt-0.5 font-semibold text-ink">{value}</dd></div> : null)}
    </dl>
    {children && <div className="space-y-2 pt-2 empty:hidden">{children}</div>}
  </section>;
}

export function Team({ leader, email, people = [] }: {
  leader?: string; email?: string; people?: (Proponent & { is_lead?: boolean })[];
}) {
  const lead = people.find(p => p.is_lead) ?? people.find(p => p.name === leader) ?? people.find(p => email && p.email === email);
  const members = people.filter(p => p !== lead);
  if (!leader && !people.length) return null;
  return <Section title="Research Team">
    <ul className="divide-y divide-brandBorder">
      {[{ ...lead, name: lead?.name || leader, email: lead?.email || email }, ...members].map((person, index) => person.name && (
        <li key={index} className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0">
          <div><p className="font-semibold text-ink">{person.name}</p>
            <p className="text-xs">{[person.email, person.student_number].filter(Boolean).join(' · ')}</p></div>
          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-900">{index ? 'Proponent' : 'Lead'}</span>
        </li>
      ))}
    </ul>
  </Section>;
}

export function Members({ members, decisions, children }: {
  members?: PanelNomination['panel_invitations'] | PanelAssignment[]; decisions?: ApprovalRecord[]; children?: ReactNode;
}) {
  const panel = members?.filter(member => member.position !== 'adviser');
  if (!panel?.length && !(Array.isArray(children) ? children.length : children)) return null;
  return <Section title="Panel Members & Decisions">
    <ul className="divide-y divide-brandBorder">{panel?.map(member => {
      const decision = decisions?.find(d => d.faculty_id === member.faculty_id);
      const reason = decision?.reason || member.response_reason;
      return <li key={member.assignment_id} className="py-3 first:pt-0 last:pb-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><p className="font-semibold text-ink">{member.name}</p>
            <span className="text-xs">{member.position === 'panel_chair' ? 'Chair' : 'Member'}</span></div>
          {decisions && member.response === 'accepted'
            ? <StatusBadge status={decision?.status || 'pending'} label={!decision ? 'Awaiting review' : undefined} />
            : <StatusBadge status={member.response} />}
        </div>
        {(decision?.decided_at || (!decisions && member.responded_at)) && <p className="text-xs">{formatDateTime(decision?.decided_at || member.responded_at)}</p>}
        {reason && <p className="mt-1 whitespace-pre-wrap text-danger">Reason: {reason}</p>}
        {decision?.comments && <p className="mt-1 whitespace-pre-wrap">{decision.comments}</p>}
        {decision?.has_signature && <span className="text-xs text-success">Signed</span>}
      </li>;
    })}</ul>
    {children}
  </Section>;
}

export function DefenseScheduleSection({ app, editable = false }: { app: WorkflowApplication; editable?: boolean }) {
  const s = app.schedule;
  if (!s && !app.datetime_defense) return null;
  return <Section title="Defense Schedule">
    {s ? <>
      <StatusBadge status={s.status} label={s.scheduling_status_label} />
      <p>{scheduleSummary(s)}</p>
      {editable && (s.can_reschedule || s.can_authorize) && <ScheduleActions key={s.schedule_id} schedule={s} />}
    </> : <p>{app.datetime_defense} {app.place_defense}</p>}
  </Section>;
}

export function Documents({ path, file, signed, inline, generatedUrl, onClose, previewOnly }: {
  previewOnly?: boolean;
  path: string; file?: string; signed?: number; inline?: boolean;
  generatedUrl?: string | null; onClose?: () => void;
}) {
  const [getDocument, { isFetching }] = useLazyGetReviewDocumentQuery();
  const [getSigned, { isFetching: signing }] = useLazyGetSignedFormQuery();
  const [preview, setPreview] = useState<Blob | { text: string }>();
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!(preview instanceof Blob)) return;
    const src = URL.createObjectURL(preview);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [preview]);
  // Word files need the authenticated text preview when PDF conversion is unavailable.
  const wordFile = file?.toLowerCase().endsWith('.docx');
  useEffect(() => {
    if (!generatedUrl || !wordFile) return;
    let active = true;
    getDocument({ path, preview: true }).unwrap()
      .then(data => { if (active) setPreview(data); })
      .catch(err => { if (active) setError(workflowErrorText(err)); });
    return () => { active = false; };
  }, [generatedUrl, wordFile, getDocument, path]);
  if (!file && !signed) return null;
  const load = async (action: 'preview' | 'download' | 'signed') => {
    setError('');
    try {
      const data = action === 'signed' && signed ? await getSigned(signed).unwrap()
        : await getDocument({ path, preview: action === 'preview' }).unwrap();
      if (action === 'preview') { setPreview(data); return; }
      if (!(data instanceof Blob)) return;
      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = action === 'signed' ? 'signed-defense.pdf' : file!.split('/').pop()!;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { setError(workflowErrorText(err)); }
  };
  const content = <>
    {file && <div className="flex flex-wrap items-center gap-2">
      <FileText size={17} /><span className="mr-auto">{inline ? 'Saved form' : 'Submitted form'} · {file.split('.').pop()?.toUpperCase()}</span>
      <button type="button" className="rk-btn-secondary rk-btn-sm" disabled={isFetching}
        onClick={() => generatedUrl ? onClose?.() : preview ? setPreview(undefined) : load('preview')}>
        <Eye size={14} />{preview || generatedUrl ? 'Hide preview' : 'Preview'}</button>
      {!previewOnly && <button type="button" className="rk-btn-secondary rk-btn-sm" disabled={isFetching} onClick={() => load('download')}><Download size={14} /> Download</button>}
    </div>}
    {generatedUrl && !wordFile ? <iframe title="Application preview" className="h-[65dvh] w-full rounded-lg border" src={generatedUrl} />
      : preview instanceof Blob ? url && <iframe title="Document preview" className="h-[55dvh] w-full rounded-lg border" src={url} />
      : preview && <p className="whitespace-pre-line break-words rounded-lg bg-brandSurface p-4">{preview.text || 'No text preview available.'}</p>}
    {signed && <button disabled={signing} className="rk-link" onClick={() => load('signed')}>Download signed defense form</button>}
    {error && <p role="alert" className="text-danger">{error}</p>}
  </>;
  return inline ? <div className="mt-3 space-y-3 text-sm">{content}</div> : <Section title="Documents">{content}</Section>;
}
