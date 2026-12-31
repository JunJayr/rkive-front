'use client';

import { useEffect, useRef, useState } from 'react';
import { FiEye, FiSave, FiTrash2, FiUploadCloud, FiUser } from 'react-icons/fi';

import { ActionSpinner, Notice } from '@/components/common/Feedback';
import Spinner from '@/components/common/Spinner';
import AdminSidebar from '@/components/common/admin/Sidebar';
import { Field } from '@/components/common/auth/AuthFields';
import FacultySidebar from '@/components/common/faculty/FacultySidebar';
import Sidebar from '@/components/common/Sidebar';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import SignaturePad from '@/components/common/workflow/SignaturePad';
import { workflowErrorText, workflowInputClass } from '@/components/common/workflow/errors';
import Layout from '@/components/utils/Layout';
import { useAppSelector } from '@/redux/hooks';
import {
  ACCOUNT_TYPE_LABELS,
  useChangeEmailMutation,
  useChangePasswordMutation,
  useDeleteProfileSignatureMutation,
  useGetProfileQuery,
  useLazyGetProfileSignatureImageQuery,
  useUpdateProfileMutation,
  useUploadProfileSignatureMutation,
  type AccountType,
} from '@/redux/features/authApiSlice';

type NoticeState = { tone: 'success' | 'error'; text: string } | null;

const ROLE_HOME: Record<AccountType, string> = {
  student: '/user',
  panel: '/faculty/dashboard',
  department_head: '/department-head',
  dean: '/dean',
  admin: '/admin',
};

export default function ProfilePage() {
  const auth = useAppSelector((state) => state.auth);
  const role = auth.accountType;
  const activeRoles = auth.roles?.length ? auth.roles : [role];
  const hasFacultyRole = activeRoles.some((r) => r === 'panel' || r === 'department_head' || r === 'dean');
  const sidebar = hasFacultyRole
    ? <FacultySidebar />
    : role === 'admin' || activeRoles.includes('admin')
      ? <AdminSidebar />
      : <Sidebar />;
  const dashboardHref = hasFacultyRole ? '/faculty/dashboard' : (ROLE_HOME[role] || '/user');
  const notificationsHref = hasFacultyRole ? '/faculty/notifications' : role === 'student' ? '/user/notifications' : dashboardHref;

  const { data: profile, isLoading, refetch } = useGetProfileQuery();
  const [updateProfile, { isLoading: savingProfile }] = useUpdateProfileMutation();
  const [uploadSignature, { isLoading: savingSignature }] = useUploadProfileSignatureMutation();
  const [deleteSignature, { isLoading: removingSignature }] = useDeleteProfileSignatureMutation();
  const [fetchSignatureImage] = useLazyGetProfileSignatureImageQuery();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [changeEmail, { isLoading: changingEmail }] = useChangeEmailMutation();
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailNotice, setEmailNotice] = useState<NoticeState>(null);
  const seeded = useRef(false);
  const [notice, setNotice] = useState<NoticeState>(null);
  const [signatureNotice, setSignatureNotice] = useState<NoticeState>(null);
  const [changePassword, { isLoading: changingPassword }] = useChangePasswordMutation();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordNotice, setPasswordNotice] = useState<NoticeState>(null);
  const [newSignatureFile, setNewSignatureFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    if (!profile || seeded.current) return;
    seeded.current = true;
    setFirstName(profile.first_name || '');
    setLastName(profile.last_name || '');
  }, [profile]);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const loadPreview = async () => {
    setPreviewLoading(true);
    try {
      const blob = await fetchSignatureImage().unwrap();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (error) {
      setSignatureNotice({ tone: 'error', text: workflowErrorText(error) });
    } finally {
      setPreviewLoading(false);
    }
  };

  const saveProfile = async () => {
    setNotice(null);
    if (!firstName.trim() || !lastName.trim()) {
      setNotice({ tone: 'error', text: 'First and last name are required.' });
      return;
    }
    try {
      await updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
      }).unwrap();
      setNotice({ tone: 'success', text: 'Profile updated.' });
      void refetch();
    } catch (error) {
      setNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  const saveSignature = async () => {
    if (!newSignatureFile) return;
    setSignatureNotice(null);
    const body = new FormData();
    body.append('signature', newSignatureFile);
    try {
      await uploadSignature(body).unwrap();
      setSignatureNotice({ tone: 'success', text: 'Signature saved.' });
      setNewSignatureFile(null);
      setConfirmRemove(false);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      void refetch();
    } catch (error) {
      setSignatureNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  const removeSignature = async () => {
    setSignatureNotice(null);
    try {
      await deleteSignature().unwrap();
      setSignatureNotice({ tone: 'success', text: 'Signature removed.' });
      setConfirmRemove(false);
      setNewSignatureFile(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      void refetch();
    } catch (error) {
      setSignatureNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  const saveEmail = async (form: HTMLFormElement) => {
    const data = new FormData(form);
    const newEmail = String(data.get('new_email')).trim().toLowerCase();
    if (newEmail === profile?.email.toLowerCase()) {
      setEmailNotice({ tone: 'error', text: 'Enter a different email address.' });
      return;
    }
    setEmailNotice(null);
    try {
      await changeEmail({ new_email: newEmail, current_password: String(data.get('current_password')) }).unwrap();
      setEditingEmail(false);
      setEmailNotice({ tone: 'success', text: 'Use your new email to sign in.' });
      void refetch();
    } catch (error) {
      setEmailNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  const savePassword = async () => {
    setPasswordNotice(null);
    if (!currentPassword || !newPassword) {
      setPasswordNotice({ tone: 'error', text: 'Enter your current password and a new password.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordNotice({ tone: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        re_new_password: confirmPassword,
      }).unwrap();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice({ tone: 'success', text: 'Password updated.' });
    } catch (error) {
      setPasswordNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  const busy = savingProfile || savingSignature || removingSignature || changingEmail;

  return (
    <Layout>
      <DashboardShell sidebar={sidebar} notificationsHref={notificationsHref} dashboardHref={dashboardHref}>
        <DashboardHeader
          eyebrow="Your account"
          title="Profile"
        />

        {isLoading ? (
          <section className="rk-card p-6" aria-label="Profile">
            <ActionSpinner label="Loading profile" />
          </section>
        ) : (
          <div className="space-y-6">
            <section className="rk-card space-y-4 p-5 sm:p-6" aria-label="Profile information">
              <h2 className="flex items-center gap-2 font-sans text-base font-bold text-ink">
                <FiUser aria-hidden /> Profile information
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="rk-label">First name *</span>
                  <input className={workflowInputClass} value={firstName} onChange={(e) => setFirstName(e.target.value)} disabled={busy} />
                </label>
                <label className="block">
                  <span className="rk-label">Last name *</span>
                  <input className={workflowInputClass} value={lastName} onChange={(e) => setLastName(e.target.value)} disabled={busy} />
                </label>
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <label className="rk-label" htmlFor="profile-email">Email</label>
                    {!editingEmail && <button type="button" className="rk-link !text-xs" disabled={busy || changingPassword}
                      onClick={() => { setEditingEmail(true); setEmailNotice(null); }}>Change email</button>}
                  </div>
                  <input id="profile-email" className={workflowInputClass} value={profile?.email || ''} readOnly />
                </div>
                <label className="block">
                  <span className="rk-label">Department</span>
                  <input className={workflowInputClass} value={profile?.department || 'Unassigned'} disabled readOnly />
                </label>
              </div>
              {editingEmail && <form aria-label="Change email" className="space-y-3 rounded-lg bg-brandSurface p-4"
                onSubmit={event => { event.preventDefault(); if (!busy && !changingPassword) void saveEmail(event.currentTarget); }}>
                <div className="grid gap-4 text-[15px] sm:grid-cols-2">
                  <Field name="new_email" label="New email" type="email" required autoComplete="email" disabled={changingEmail} />
                  <Field id="email-current-password" name="current_password" label="Current password" type="password"
                    required autoComplete="current-password" disabled={changingEmail} />
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="rk-btn-primary rk-btn-sm" disabled={busy || changingPassword}>
                    {changingEmail ? 'Updating…' : 'Update email'}
                  </button>
                  <button type="button" className="rk-btn-secondary rk-btn-sm" disabled={changingEmail}
                    onClick={() => { setEditingEmail(false); setEmailNotice(null); }}>Cancel</button>
                </div>
              </form>}
              {emailNotice && <Notice tone={emailNotice.tone} title="Email" message={emailNotice.text} />}
              <p className="text-xs text-mutedSlate">
                Roles: <span className="font-semibold text-ink">{activeRoles.map(r => ACCOUNT_TYPE_LABELS[r]).join(' · ')}</span>
              </p>
              <div className="flex items-center gap-3">
                {savingProfile ? <ActionSpinner label="Saving profile" /> : null}
                <button type="button" className="rk-btn-primary" onClick={() => void saveProfile()} disabled={busy}>
                  <FiSave size={15} aria-hidden /> Save profile
                </button>
              </div>
              {notice ? <Notice tone={notice.tone} title="Profile" message={notice.text} /> : null}
            </section>

            <section className="rk-card space-y-4 p-5 sm:p-6" aria-label="Digital signature">
              <h2 className="font-sans text-base font-bold text-ink">Digital signature</h2>
              {profile?.has_signature ? (
                  previewUrl ? (
                    <div className="space-y-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={previewUrl} alt="Your saved signature" className="max-h-28 rounded-lg border border-brandBorder bg-white object-contain p-2" />
                      <button type="button" className="rk-link inline-flex items-center gap-1 !text-xs" onClick={() => { URL.revokeObjectURL(previewUrl); setPreviewUrl(null); }}>
                        Hide signature
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="rk-btn-secondary rk-btn-sm" onClick={() => void loadPreview()} disabled={previewLoading}>
                      {previewLoading ? <Spinner sm /> : <><FiEye size={14} aria-hidden /> View saved signature</>}
                    </button>
                  )
                ) : (
                  <p className="text-sm text-mutedSlate">No signature saved.</p>
                )}

              <SignaturePad disabled={busy} onChange={setNewSignatureFile} />

              <label className="block">
                <span className="rk-label">Upload signature</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/gif,image/webp"
                  className="rk-file-input"
                  disabled={busy}
                  onChange={(event) => setNewSignatureFile(event.target.files?.[0] ?? null)}
                />
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="rk-btn-primary"
                  onClick={() => void saveSignature()}
                  disabled={busy || !newSignatureFile}
                >
                  {savingSignature ? <Spinner sm className="text-current" /> : <><FiUploadCloud size={15} aria-hidden /> Save signature</>}
                </button>
                {profile?.has_signature ? (
                  confirmRemove ? (
                    <span className="inline-flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                      Remove your signature? Past approvals stay unchanged.
                      <button type="button" className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60" onClick={() => void removeSignature()} disabled={busy}>
                        Confirm removal
                      </button>
                      <button type="button" className="rk-button-secondary !px-3 !py-1.5" onClick={() => setConfirmRemove(false)}>
                        Keep signature
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="rk-btn-danger-outline" onClick={() => setConfirmRemove(true)} disabled={busy}>
                      <FiTrash2 size={14} aria-hidden /> Remove signature
                    </button>
                  )
                ) : null}
              </div>
              {signatureNotice ? <Notice tone={signatureNotice.tone} title="Signature" message={signatureNotice.text} /> : null}
            </section>

            <form className="rk-card space-y-4 p-5 sm:p-6" aria-label="Change password"
              onSubmit={event => { event.preventDefault(); if (!changingPassword && !busy) void savePassword(); }}>
              <h2 className="font-sans text-base font-bold text-ink">Change password</h2>
              <div className="grid gap-4 text-[15px] lg:grid-cols-3">
                <Field label="Current password" name="current_password" type="password" autoComplete="current-password" placeholder="Enter current password"
                  value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} disabled={changingPassword} required />
                <Field label="New password" name="new_password" type="password" autoComplete="new-password" placeholder="Enter new password"
                  value={newPassword} onChange={e => setNewPassword(e.target.value)} disabled={changingPassword} required />
                <Field label="Confirm new password" name="re_new_password" type="password" autoComplete="new-password" placeholder="Repeat new password"
                  value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} disabled={changingPassword} required />
              </div>
              <button type="submit" className="rk-btn-primary" disabled={changingPassword || busy}>
                {changingPassword ? <Spinner sm className="text-current" /> : <FiSave size={15} aria-hidden />} Update password
              </button>
              {passwordNotice ? <Notice tone={passwordNotice.tone} title="Password" message={passwordNotice.text} /> : null}
            </form>
          </div>
        )}
      </DashboardShell>
    </Layout>
  );
}
