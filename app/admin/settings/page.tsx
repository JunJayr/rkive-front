'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { toast } from 'react-toastify';
import { ClipboardList, FileText, Save, Settings as SettingsIcon, Users } from 'lucide-react';

import Sidebar from '@/components/common/admin/Sidebar';
import TemplateRevisionForm from '@/components/common/admin/TemplateRevisionForm';
import { EmptyState, Notice, StatusBadge } from '@/components/common/Feedback';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import Spinner from '@/components/common/Spinner';
import {
  useGetSystemSettingsQuery,
  useUpdateSystemSettingsMutation,
  useGetOfficialTemplatesQuery,
  useUpdateOfficialTemplateMutation,
  useAdminUpdateApplicationTemplateMutation,
  useAdminUpdatePanelTemplateMutation,
} from '@/redux/features/authApiSlice';

export default function AdminSettingsPage() {
  return <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin">
    <DashboardHeader title="Settings & Templates" subtitle="Manage shared settings, official templates, and ISO form revisions." />
    <Suspense fallback={<p>Loading settings…</p>}><SettingsTabs /></Suspense>
  </DashboardShell>;
}

const tabs = [
  ['general', 'Settings & templates'],
  ['application', 'ISO Application Form'],
  ['nomination', 'ISO Panel Nomination'],
] as const;

function SettingsTabs() {
  const value = useSearchParams().get('tab');
  const active = tabs.find(([key]) => key === value)?.[0] ?? 'general';
  const [updateApplication] = useAdminUpdateApplicationTemplateMutation();
  const [updatePanel] = useAdminUpdatePanelTemplateMutation();
  return <>
    <nav aria-label="Template settings" className="mb-5 grid gap-1 rounded-xl border border-brandBorder bg-white p-1.5 sm:grid-cols-3">
      {tabs.map(([key, label]) => <Link key={key} href={`/admin/settings?tab=${key}`} scroll={false}
        aria-current={active === key ? 'page' : undefined}
        className={`rounded-lg px-3 py-2.5 text-center text-sm font-semibold ${active === key ? 'bg-brandNavy text-white' : 'text-brandNavy hover:bg-brandSurface'}`}>
        {label}
      </Link>)}
    </nav>
    <div hidden={active !== 'general'}><GeneralSettings /></div>
    <div hidden={active !== 'application'}>
      <TemplateRevisionForm icon={ClipboardList} updateTemplate={args => updateApplication(args).unwrap()}
        errorFallback="Failed to update the application template." filename="template_application.docx" />
    </div>
    <div hidden={active !== 'nomination'}>
      <TemplateRevisionForm icon={Users} updateTemplate={args => updatePanel(args).unwrap()}
        errorFallback="Failed to update the panel nomination template." filename="template_panel.docx" />
    </div>
  </>;
}

function GeneralSettings() {
  const { data: settings, isLoading } = useGetSystemSettingsQuery();
  const { data: templates, refetch: refetchTemplates } = useGetOfficialTemplatesQuery();
  const [updateSettings, { isLoading: savingSettings }] = useUpdateSystemSettingsMutation();
  const [updateTemplate, { isLoading: savingTemplate }] = useUpdateOfficialTemplateMutation();

  const [settingsDraft, setSettingsDraft] = useState<Record<string, string> | null>(null);
  const [templateDrafts, setTemplateDrafts] = useState<Record<string, { revision: string; form_number: string; effective_date: string; file: File | null }>>({});
  const [error, setError] = useState('');

  const currentSettings = settingsDraft ?? settings ?? {};

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      await updateSettings(currentSettings).unwrap();
      setSettingsDraft(null);
      toast.success('Shared settings saved.');
    } catch (e) {
      setError((e as { data?: { error?: string } })?.data?.error || 'Unable to save settings.');
    }
  };

  const saveTemplate = async (code: string) => {
    setError('');
    const draft = templateDrafts[code];
    if (!draft) return;
    const body = new FormData();
    body.append('revision', draft.revision);
    body.append('form_number', draft.form_number);
    if (draft.effective_date) body.append('effective_date', draft.effective_date);
    if (draft.file) body.append('file', draft.file);
    try {
      await updateTemplate({ code, data: body }).unwrap();
      setTemplateDrafts((prev) => ({ ...prev, [code]: { ...draft, file: null } }));
      refetchTemplates();
      toast.success('Official template updated.');
    } catch (e) {
      setError((e as { data?: { error?: string } })?.data?.error || 'Unable to update template.');
    }
  };

  return (
    <>

      {error && (
        <div className="mb-6">
          <Notice tone="error" title="Action needed" message={error} />
        </div>
      )}

      {isLoading ? (
        <div className="mb-6 space-y-3" role="status" aria-label="Loading settings">
          <div className="rk-skeleton h-48 w-full" />
          <div className="rk-skeleton h-48 w-full" />
        </div>
      ) : null}

      <Panel
        title={
          <span className="flex items-center gap-2">
            <SettingsIcon size={16} className="text-brandNavy" aria-hidden /> Shared settings
          </span>
        }
        description="Values are available to the whole RKIVE workflow."
        className="mb-6"
      >
        <form onSubmit={saveSettings} className="grid gap-4 sm:grid-cols-2">
          {Object.entries(currentSettings).map(([key, value]) => (
            <div key={key}>
              <label htmlFor={`setting-${key}`} className="rk-label capitalize">{key.replace(/_/g, ' ')}</label>
              <input
                id={`setting-${key}`}
                value={value}
                onChange={(e) => setSettingsDraft({ ...currentSettings, [key]: e.target.value })}
                className="rk-input"
              />
            </div>
          ))}
          {!Object.keys(currentSettings).length && (
            <p className="text-sm text-mutedSlate sm:col-span-2">No shared settings have been configured yet.</p>
          )}
          <div className="sm:col-span-2">
            <span className="rk-label" id="new-setting-label">Add or update a setting</span>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="new-setting-label">
              <input id="new-setting-key" placeholder="setting_key" aria-label="New setting key" className="rk-input min-w-40 flex-1" />
              <input id="new-setting-value" placeholder="value" aria-label="New setting value" className="rk-input min-w-40 flex-1" />
              <button type="button" onClick={() => {
                const keyInput = document.getElementById('new-setting-key') as HTMLInputElement | null;
                const valueInput = document.getElementById('new-setting-value') as HTMLInputElement | null;
                const key = keyInput?.value.trim();
                if (!key) return;
                setSettingsDraft({ ...currentSettings, [key]: valueInput?.value || '' });
                if (keyInput) keyInput.value = '';
                if (valueInput) valueInput.value = '';
              }} className="rk-btn-secondary">Add</button>
            </div>
          </div>
          <div className="sm:col-span-2">
            <button type="submit" disabled={savingSettings} className="rk-btn-primary disabled:opacity-50">
              {savingSettings ? <Spinner sm /> : <><Save size={16} aria-hidden /> Save settings</>}
            </button>
          </div>
        </form>
      </Panel>

      <Panel
        title={
          <span className="flex items-center gap-2">
            <FileText size={16} className="text-brandNavy" aria-hidden /> Official document templates
          </span>
        }
        description="Revision metadata and the DOCX file used to generate official defense forms."
      >
        <div className="space-y-4">
          {(templates || []).map((template) => {
            const draft = templateDrafts[template.code] || {
              revision: template.revision,
              form_number: template.form_number,
              effective_date: template.effective_date || '',
              file: null,
            };
            return (
              <div key={template.code} className="rounded-xl border border-brandBorder p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-sans text-sm font-bold text-ink">{template.name}</h3>
                    <p className="mt-0.5 text-xs text-mutedSlate">
                      <span className="rk-id">{template.code}</span> · currently {template.form_number || '—'} rev {template.revision || '—'}
                    </p>
                  </div>
                  <StatusBadge status={template.is_active ? 'active' : 'inactive'} />
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor={`tpl-form-${template.code}`} className="rk-label">Form number</label>
                    <input id={`tpl-form-${template.code}`} value={draft.form_number} onChange={(e) => setTemplateDrafts((prev) => ({ ...prev, [template.code]: { ...draft, form_number: e.target.value } }))} placeholder="Form number" className="rk-input" />
                  </div>
                  <div>
                    <label htmlFor={`tpl-rev-${template.code}`} className="rk-label">Revision</label>
                    <input id={`tpl-rev-${template.code}`} value={draft.revision} onChange={(e) => setTemplateDrafts((prev) => ({ ...prev, [template.code]: { ...draft, revision: e.target.value } }))} placeholder="Revision" className="rk-input" />
                  </div>
                  <div>
                    <label htmlFor={`tpl-date-${template.code}`} className="rk-label">Effective date</label>
                    <input id={`tpl-date-${template.code}`} type="date" value={draft.effective_date} onChange={(e) => setTemplateDrafts((prev) => ({ ...prev, [template.code]: { ...draft, effective_date: e.target.value } }))} className="rk-input" />
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <div className="min-w-56 flex-1">
                    <label htmlFor={`tpl-file-${template.code}`} className="rk-label">Template file (.docx)</label>
                    <input id={`tpl-file-${template.code}`} type="file" accept=".docx" onChange={(e) => setTemplateDrafts((prev) => ({ ...prev, [template.code]: { ...draft, file: e.target.files?.[0] ?? null } }))} className="rk-file-input" />
                  </div>
                  <button type="button" onClick={() => void saveTemplate(template.code)} disabled={savingTemplate} className="rk-btn-primary rk-btn-sm self-end disabled:opacity-50">
                    {savingTemplate ? 'Saving…' : 'Save template'}
                  </button>
                </div>
              </div>
            );
          })}
          {!templates?.length && !isLoading && (
            <EmptyState title="No official templates configured" description="Official document templates will appear here once they are configured." />
          )}
        </div>
      </Panel>
    </>
  );
}
