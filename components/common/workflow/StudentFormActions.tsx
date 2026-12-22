'use client';

import { useEffect, useState } from 'react';
import { FiCheckCircle, FiDownload, FiEye } from 'react-icons/fi';
import { workflowErrorText } from './errors';

export const submittedMessage = 'Submitted successfully. Your adviser will review your submission next.';

export function SubmissionConfirmation() {
  return (
    <p role="status" className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-900">
      <FiCheckCircle aria-hidden className="shrink-0" /> {submittedMessage}
    </p>
  );
}

export function SignedFormActions({ load, filename }: { load: () => Promise<Blob>; filename: string }) {
  const [preview, setPreview] = useState<Blob>();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!preview) return;
    const src = URL.createObjectURL(preview);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [preview]);

  async function open(download: boolean) {
    setError('');
    if (!download && preview) {
      setPreview(undefined);
      setUrl('');
      return;
    }
    setLoading(true);
    try {
      const pdf = preview ?? await load();
      if (!download) {
        setPreview(pdf);
        return;
      }
      const link = document.createElement('a');
      const src = URL.createObjectURL(pdf);
      link.href = src;
      link.download = filename;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(src), 1000);
    } catch (err) {
      setError(workflowErrorText(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <button type="button" className="rk-btn-secondary" disabled={loading} aria-expanded={!!preview} onClick={() => void open(false)}>
          <FiEye aria-hidden /> {preview ? 'Hide preview' : 'Preview'}
        </button>
        <button type="button" className="rk-btn-primary" disabled={loading} onClick={() => void open(true)}>
          <FiDownload aria-hidden /> Download Signed Official Form
        </button>
      </div>
      {loading && <p role="status" className="text-right text-sm text-mutedSlate">Preparing signed form…</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {url && <iframe title="Signed official form preview" className="h-[65dvh] w-full rounded-lg border" src={url} />}
    </div>
  );
}
