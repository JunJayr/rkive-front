'use client';

import { useState, type ComponentType, type FormEvent } from 'react';
import { Download, Info } from 'lucide-react';

import { Notice } from '@/components/common/Feedback';
import Spinner from '@/components/common/Spinner';

type IconType = ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean }>;

/**
 * Shared ISO template revision form (application & panel nomination):
 * collects revision number + date, regenerates the DOCX on the server,
 * and downloads the generated file. The mutation stays in the page; this
 * component owns only the form state and presentation.
 */
export default function TemplateRevisionForm({
  icon: Icon,
  updateTemplate,
  errorFallback,
  filename,
}: {
  icon: IconType;
  updateTemplate: (args: { rev: string; date: string }) => Promise<Blob>;
  errorFallback: string;
  filename: string;
}) {
  const [rev, setRev] = useState('');
  const [date, setDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const blob = await updateTemplate({ rev, date });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err?.data?.error || errorFallback);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rk-card overflow-hidden">
      <div className="flex items-center gap-4 border-b border-brandBorder bg-brandSurface/50 px-5 py-5 sm:px-6">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brandNavy-50 text-brandNavy">
          <Icon size={22} aria-hidden />
        </div>
        <div>
          <h2 className="font-sans text-lg font-bold text-ink">Template revision</h2>
          <p className="mt-0.5 text-xs text-mutedSlate">Provide the revision number and date used in the template.</p>
        </div>
      </div>

      <form onSubmit={(event) => void onSubmit(event)} className="space-y-5 p-5 sm:p-6">
        {error && <Notice tone="error" title="Template could not be generated." message={error} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${filename}-rev`} className="rk-label">Revision</label>
            <input id={`${filename}-rev`} value={rev} onChange={(e) => setRev(e.target.value)} placeholder="e.g. 02" className="rk-input" />
          </div>
          <div>
            <label htmlFor={`${filename}-date`} className="rk-label">Date</label>
            <input id={`${filename}-date`} value={date} onChange={(e) => setDate(e.target.value)} placeholder="e.g. 2026-11-09" className="rk-input" />
          </div>
        </div>
        <div className="flex items-start gap-2.5 rounded-xl border border-brandNavy-100 bg-brandNavy-50/60 px-4 py-3 text-xs leading-5 text-brandNavy">
          <Info size={15} className="mt-0.5 shrink-0" aria-hidden />
          <span>This action updates the server-side template file and returns the generated DOCX for download.</span>
        </div>
        <div className="flex justify-end border-t border-brandBorder pt-5">
          <button type="submit" disabled={loading} className="rk-btn-amber disabled:opacity-60">
            {loading ? <Spinner sm /> : <><Download size={16} aria-hidden /> Generate &amp; download</>}
          </button>
        </div>
      </form>
    </div>
  );
}
