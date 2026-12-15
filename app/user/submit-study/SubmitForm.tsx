'use client';

import { useEffect, useRef } from 'react';
import {
  BookOpen,
  CheckCircle2,
  File,
  FileText,
  Info,
  Send,
  UploadCloud,
} from 'lucide-react';

import { useManuscriptSubmission } from '@/hooks';

import Spinner from '@/components/common/Spinner';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Sidebar from '@/components/common/Sidebar';
import Layout from '@/components/utils/Layout';

export default function SubmitForm() {
  const {
    title,
    description,
    file,
    isLoading,
    onChangeTitle,
    onChangeDescription,
    onChangeFile,
    onSubmit,
  } = useManuscriptSubmission();

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Preserve the original body scroll lock.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;

    if (isLoading) {
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isLoading]);

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) {
      return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <Layout>
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user#notifications" dashboardHref="/user" maxWidth="max-w-5xl">
        <DashboardHeader
          eyebrow="Academic repository"
          title="Manuscript Submission"
          subtitle="Submit your completed research manuscript to the academic repository. Provide the research title, abstract, and PDF document before submitting."
        />

        <div className="rk-card overflow-hidden">
          <div className="flex items-center gap-4 border-b border-brandBorder bg-brandSurface/50 px-5 py-5 sm:px-6">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brandNavy-50 text-brandNavy">
              <FileText size={22} aria-hidden />
            </div>
            <div>
              <h2 className="font-sans text-lg font-bold text-ink">Manuscript details</h2>
              <p className="mt-0.5 text-xs text-mutedSlate">Complete all required fields to submit your research document.</p>
            </div>
          </div>

          <form onSubmit={onSubmit} className="space-y-9 p-5 sm:p-6">
            <section className="space-y-5">
              <div className="flex items-center gap-3 border-b border-brandBorder pb-4">
                <BookOpen size={19} className="text-brandNavy" aria-hidden />
                <h3 className="font-sans text-lg font-bold text-ink">Research information</h3>
              </div>

              <div>
                <label htmlFor="manuscript-title" className="rk-label">
                  Manuscript title <span className="text-danger" aria-hidden="true">*</span>
                </label>
                <input
                  id="manuscript-title"
                  type="text"
                  value={title}
                  onChange={onChangeTitle}
                  required
                  disabled={isLoading}
                  placeholder="Enter the complete title of your research"
                  className="rk-input"
                />
                <p className="rk-hint">Use the official title appearing on your manuscript.</p>
              </div>

              <div>
                <label htmlFor="manuscript-description" className="rk-label">
                  Description / abstract <span className="text-danger" aria-hidden="true">*</span>
                </label>
                <textarea
                  id="manuscript-description"
                  value={description}
                  onChange={onChangeDescription}
                  rows={7}
                  required
                  disabled={isLoading}
                  placeholder="Provide a concise overview of your research, including its objectives, methodology, and findings…"
                  className="rk-textarea leading-7"
                />
                <div className="mt-1.5 flex items-center justify-between gap-3">
                  <p className="text-xs text-mutedSlate/80">Include the key information from your research abstract.</p>
                  <span className="shrink-0 text-xs font-medium tabular-nums text-mutedSlate/80" aria-live="polite">
                    {description.length} characters
                  </span>
                </div>
              </div>
            </section>

            <section className="space-y-5">
              <div className="flex items-center gap-3 border-b border-brandBorder pb-4">
                <UploadCloud size={20} className="text-brandNavy" aria-hidden />
                <h3 className="font-sans text-lg font-bold text-ink">Manuscript document</h3>
              </div>

              <div>
                <label htmlFor="manuscript-file" className="rk-label">
                  Upload PDF manuscript <span className="text-danger" aria-hidden="true">*</span>
                </label>

                <div
                  className={`relative rounded-xl border-2 border-dashed p-8 text-center transition ${
                    file
                      ? 'border-success/40 bg-success/10'
                      : 'border-brandBorder bg-brandSurface/60 hover:border-brandNavy-200 hover:bg-brandNavy-50/40'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    id="manuscript-file"
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={onChangeFile}
                    required
                    disabled={isLoading}
                    className="sr-only"
                  />

                  {file ? (
                    <div className="flex flex-col items-center">
                      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-success/15 text-success">
                        <CheckCircle2 size={28} aria-hidden />
                      </div>
                      <p className="max-w-full break-all text-sm font-bold text-ink">{file.name}</p>
                      <p className="mt-2 text-xs text-mutedSlate">{formatFileSize(file.size)}</p>
                      <p className="mt-3 text-xs font-semibold text-[#0c5c3f]">File selected</p>
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => fileInputRef.current?.click()}
                        className="rk-btn-secondary mt-5 disabled:opacity-50"
                      >
                        Change file
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center">
                      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-brandNavy-50 text-brandNavy">
                        <UploadCloud size={28} aria-hidden />
                      </div>
                      <h4 className="font-sans text-base font-bold text-ink">Upload your manuscript</h4>
                      <p className="mt-2 text-sm text-mutedSlate">Select the PDF file containing your completed research.</p>
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => fileInputRef.current?.click()}
                        className="rk-btn-primary mt-5 disabled:opacity-50"
                      >
                        Browse files
                      </button>
                      <p className="mt-4 text-xs text-mutedSlate/80">Accepted format: PDF</p>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <div className="flex items-start gap-3 rounded-xl border border-brandNavy-100 bg-brandNavy-50/60 p-5">
              <Info size={18} className="mt-0.5 shrink-0 text-brandNavy" aria-hidden />
              <div>
                <p className="text-sm font-bold text-brandNavy">Before submitting</p>
                <p className="mt-1 text-xs leading-6 text-mutedSlate">
                  Verify that your manuscript title and abstract are correct, and ensure that you have
                  selected the intended PDF document.
                </p>
              </div>
            </div>

            <div className="flex flex-col items-center justify-between gap-4 border-t border-brandBorder pt-6 sm:flex-row">
              <p className="flex items-center gap-2 text-xs text-mutedSlate/80">
                <File size={15} aria-hidden />
                PDF manuscript submission
              </p>
              <button type="submit" disabled={isLoading} className="rk-btn-amber w-full px-8 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
                {isLoading ? (
                  <>
                    <Spinner sm />
                    Submitting…
                  </>
                ) : (
                  <>
                    <Send size={16} aria-hidden />
                    Submit manuscript
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </DashboardShell>

      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Submitting manuscript"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-brandNavy/50 p-4 backdrop-blur-sm"
        >
          <div className="flex flex-col items-center gap-3 rounded-xl bg-white px-8 py-6 shadow-rk-lg">
            <Spinner />
            <p className="text-sm font-bold text-ink">Submitting manuscript…</p>
            <p className="text-center text-xs text-mutedSlate">Please wait while your document is uploaded.</p>
          </div>
        </div>
      )}
    </Layout>
  );
}
