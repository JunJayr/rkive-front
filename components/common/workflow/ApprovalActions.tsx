'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import { FiAlertCircle, FiCheckCircle, FiPenTool, FiShield } from 'react-icons/fi';

import { Notice } from '@/components/common/Feedback';
import Spinner from '@/components/common/Spinner';
import {
  useDeanFinalApproveApplicationMutation,
  useRecommendApplicationMutation,
  type WorkflowApplication,
} from '@/redux/features/authApiSlice';
import { workflowErrorText, workflowInputClass } from './errors';
import ConfirmationModal from './ConfirmationModal';

type NoticeState = { tone: 'success' | 'error'; text: string } | null;

const labelClass = 'rk-label';

/** True when every non-adviser panel member approved this attempt. */
export function panelReviewComplete(application: WorkflowApplication): boolean {
  return Boolean(application.panel_review_completed_at || application.panel_confirmations?.all_approved);
}

/**
 * Step 3 of the defense chain: Department Head recommendation.
 * Backend requires panel review to be complete and a reason when returning.
 */
export function DhRecommendCard({ application }: { application: WorkflowApplication }) {
  const [recommend, { isLoading: saving }] = useRecommendApplicationMutation();
  const [comments, setComments] = useState('');
  const [notice, setNotice] = useState<NoticeState>(null);

  const ready = application.status === 'panel_review' && panelReviewComplete(application);

  const submit = async (approved: boolean) => {
    setNotice(null);
    if (!approved && !comments.trim()) {
      setNotice({ tone: 'error', text: 'A reason is required when returning an application.' });
      return;
    }
    try {
      await recommend({ applicationID: application.application_id, attempt: application.attempt, approved, comments: comments.trim() }).unwrap();
      setNotice({ tone: 'success', text: approved ? 'Recommended to the Dean for final approval.' : 'Application returned to the research group.' });
      setComments('');
    } catch (error) {
      setNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  return (
    <section className="rk-card space-y-3 p-5" aria-label="Department Head recommendation">
      <h4 className="flex items-center gap-2 font-sans text-sm font-bold text-ink"><FiShield aria-hidden /> Department Head recommendation</h4>
      {!ready ? (
        <p className="text-xs leading-5 text-mutedSlate">
          Recommendation unlocks after the Adviser endorses the application and every assigned panel
          member approves with a signature. Current status: {(application.status || 'draft').replace(/_/g, ' ')}.
        </p>
      ) : (
        <>
          <p className="text-xs leading-5 text-mutedSlate">
            Panel review is complete. Recommending sends this application to the Dean for final
            approval — it is not finally approved yet.
          </p>
          <div>
            <label htmlFor={`dh-recommend-comments-${application.application_id}`} className={labelClass}>Comments (required to return)</label>
            <textarea
              id={`dh-recommend-comments-${application.application_id}`}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              rows={3}
              placeholder="Recommendation note, or the reason for returning…"
              className={workflowInputClass}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void submit(true)} disabled={saving} className="rk-button-primary inline-flex items-center gap-2 disabled:opacity-50">
              {saving ? <Spinner sm /> : <><FiCheckCircle size={15} /> Recommend approval</>}
            </button>
            <button type="button" onClick={() => void submit(false)} disabled={saving} className="rk-button-secondary disabled:opacity-50">
              Return application
            </button>
          </div>
        </>
      )}
      {notice ? <Notice tone={notice.tone} title="Department Head recommendation" message={notice.text} /> : null}
    </section>
  );
}

/**
 * Step 4: Dean final approval. Only accounts the backend recognises as Dean
 * (account_type 'dean' / is_dean, or Superadmin oversight) can use this; the
 * backend endpoint enforces that regardless of what the UI shows.
 * Returning requires a reason. An uploaded signature is affixed as the Dean
 * final-approval signature.
 */
export function DeanFinalApproveCard({
  application,
  onDecided,
}: {
  application: WorkflowApplication;
  onDecided?: () => void;
}) {
  const [finalApprove, { isLoading: saving }] = useDeanFinalApproveApplicationMutation();
  const [comments, setComments] = useState('');
  const [signature, setSignature] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeState>(null);
  const [pendingAction, setPendingAction] = useState<boolean | null>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const chooseSignature = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSignature(file);
    setPreview(file ? URL.createObjectURL(file) : null);
  };

  const submit = async (approved: boolean) => {
    setNotice(null);
    if (!approved && !comments.trim()) {
      setNotice({ tone: 'error', text: 'A reason is required when returning an application to the Department Head / research group.' });
      return;
    }
    try {
      await finalApprove({
        applicationID: application.application_id,
        attempt: application.attempt,
        approved,
        comments: comments.trim(),
        signature: approved ? signature : null,
      }).unwrap();
      setNotice({
        tone: 'success',
        text: approved
          ? 'Dean final approval recorded. This defense is now finally approved.'
          : 'Application returned with your reason recorded.',
      });
      setComments('');
      setSignature(null);
      setPreview(null);
      onDecided?.();
    } catch (error) {
      setNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  if (application.status !== 'recommended') {
    return (
      <section className="rk-card space-y-2 p-5" aria-label="Dean final approval">
        <h4 className="flex items-center gap-2 font-sans text-sm font-bold text-ink"><FiCheckCircle aria-hidden /> Dean final approval</h4>
        <p className="text-xs leading-5 text-mutedSlate">
          No Dean action is available for this application yet. Final approval requires the
          Department Head recommendation first. Current status: {(application.status || 'draft').replace(/_/g, ' ')}.
        </p>
        {notice ? <Notice tone={notice.tone} title="Dean final approval" message={notice.text} /> : null}
      </section>
    );
  }

  return (
    <section className="rk-card space-y-3 border-l-4 border-l-brandGold p-5" aria-label="Dean final approval">
      <div>
        <p className="rk-eyebrow mb-1">Final authority</p>
        <h4 className="flex items-center gap-2 font-serif text-base font-bold text-brandNavy"><FiCheckCircle aria-hidden /> Dean final approval</h4>
      </div>
      <p className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2.5 text-xs leading-5 text-[#7c4a08]">
        <FiAlertCircle className="mt-0.5 shrink-0" size={14} />
        <span>
          This is the final approval step. Your saved Profile signature will be snapshotted and affixed
          to this defense as the Dean final-approval signature; an upload below is only a fallback.
        </span>
      </p>
      <div>
        <label htmlFor={`dean-comments-${application.application_id}`} className={labelClass}>Comments (required to return)</label>
        <textarea
          id={`dean-comments-${application.application_id}`}
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          rows={3}
          placeholder="Final approval note, or the reason for returning…"
          className={workflowInputClass}
        />
      </div>
      <div>
        <label htmlFor={`dean-signature-${application.application_id}`} className={labelClass}>
          <FiPenTool className="mr-1 inline" size={12} /> Dean e-signature fallback upload (your saved Profile signature is used when present)
        </label>
        <input
          id={`dean-signature-${application.application_id}`}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          onChange={chooseSignature}
          disabled={saving}
          className="rk-file-input"
        />
        {preview && (
          <div className="mt-2 rounded-lg border border-brandBorder bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Selected Dean signature preview" className="max-h-20 object-contain" />
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setPendingAction(true)} disabled={saving} className="rk-button-primary inline-flex items-center gap-2 disabled:opacity-50">
          {saving ? <Spinner sm /> : <><FiCheckCircle size={15} /> Give final approval</>}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            if (!comments.trim()) {
              setNotice({ tone: 'error', text: 'A reason is required when returning an application to the Department Head / research group.' });
              return;
            }
            setPendingAction(false);
          }}
          className="rk-button-secondary disabled:opacity-50"
        >
          Return application
        </button>
      </div>
      {notice ? <Notice tone={notice.tone} title="Dean final approval" message={notice.text} /> : null}
      <ConfirmationModal
        open={pendingAction !== null}
        title={pendingAction ? 'Give Dean final approval?' : 'Return this application?'}
        message={pendingAction
          ? 'This defense will become finally approved. Your saved Profile signature (or fallback upload) will be snapshotted as your Dean final-approval signature.'
          : 'The application will be returned to the research group with your reason recorded in the approval history.'}
        confirmLabel={pendingAction ? 'Yes, give final approval' : 'Yes, return it'}
        danger={!pendingAction}
        busy={saving}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          const approved = pendingAction === true;
          setPendingAction(null);
          void submit(approved);
        }}
      />
    </section>
  );
}
