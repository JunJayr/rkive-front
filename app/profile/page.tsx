'use client';

import { useEffect, useRef, useState } from 'react';
import { FiEye, FiSave, FiTrash2, FiUploadCloud, FiUser } from 'react-icons/fi';

import { ActionSpinner, Notice } from '@/components/common/Feedback';
import Spinner from '@/components/common/Spinner';
import AdminSidebar from '@/components/common/admin/Sidebar';
import FacultySidebar from '@/components/common/faculty/FacultySidebar';
import Sidebar from '@/components/common/Sidebar';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import SignaturePad from '@/components/common/workflow/SignaturePad';
import { workflowErrorText, workflowInputClass } from '@/components/common/workflow/errors';
import Layout from '@/components/utils/Layout';
import { useDepartmentOptions } from '@/hooks';
import { useAppSelector } from '@/redux/hooks';
import {
  ACCOUNT_TYPE_LABELS,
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
  panel: '/panel/dashboard',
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
  const isPanel = activeRoles.includes('panel');
  const managesDepartment = activeRoles.includes('department_head');
  const dashboardHref = isPanel ? ROLE_HOME.panel : hasFacultyRole ? '/faculty' : (ROLE_HOME[role] || '/user');

  const { data: profile, isLoading, refetch } = useGetProfileQuery();
  const [updateProfile, { isLoading: savingProfile }] = useUpdateProfileMutation();
  const [uploadSignature, { isLoading: savingSignature }] = useUploadProfileSignatureMutation();
  const [deleteSignature, { isLoading: removingSignature }] = useDeleteProfileSignatureMutation();
  const [fetchSignatureImage] = useLazyGetProfileSignatureImageQuery();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [department, setDepartment] = useState('');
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

  const departmentOptions = useDepartmentOptions(department, profile?.department ? [profile.department] : []);

  useEffect(() => {
    if (!profile || seeded.current) return;
    seeded.current = true;
    setFirstName(profile.first_name || '');
    setLastName(profile.last_name || '');
    setDepartment(profile.department || '');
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
        department: department.trim(),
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
      setSignatureNotice({ tone: 'success', text: 'Signature saved. Future approvals will snapshot this signature; past approvals are unchanged.' });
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
      setSignatureNotice({ tone: 'success', text: 'Signature removed. Past approvals keep their signed snapshots.' });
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
      setPasswordNotice({ tone: 'success', text: 'Password updated. Use your new password the next time you sign in.' });
    } catch (error) {
      setPasswordNotice({ tone: 'error', text: workflowErrorText(error) });
    }
  };

  const busy = savingProfile || savingSignature || removingSignature;

  return (
    <Layout>
      <DashboardShell sidebar={sidebar} notificationsHref={isPanel ? '/panel/notifications' : dashboardHref} dashboardHref={dashboardHref} maxWidth="max-w-4xl">
        <DashboardHeader
          eyebrow="Your account"
          title="Profile"
          subtitle="Your name, department, and the one digital signature reused across every approval workflow. Updating your signature never changes documents you have already signed."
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
                <label className="block">
                  <span className="rk-label">Email</span>
                  <input className={workflowInputClass} value={profile?.email || ''} disabled readOnly aria-readonly="true" />
                </label>
                <label className="block">
                  <span className="rk-label">Department</span>
                  <select className={workflowInputClass} value={department} onChange={(e) => setDepartment(e.target.value)} disabled={busy || managesDepartment}>
                    <option value="">Select department</option>
                    {departmentOptions.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                  {managesDepartment && <span className="text-xs text-mutedSlate">Contact an administrator to change your managed department.</span>}
                </label>
              </div>
              <p className="text-xs text-mutedSlate">
                Roles: <span className="font-semibold text-ink">{activeRoles.map(r => ACCOUNT_TYPE_LABELS[r]).join(' · ')}</span>
                {' '}· Email and role are managed by an administrator and cannot be changed here.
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
              <div>
                <h2 className="font-sans text-base font-bold text-ink">Digital signature</h2>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-mutedSlate">
                  Create your signature once here. Every approval you confirm (panel review, adviser endorsement,
                  Department Head recommendation, Dean final approval) snapshots the signature at that moment,
                  so later updates never alter already-signed documents.
                </p>
              </div>

              <div className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-mutedSlate">Current signature</p>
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
                  <p className="text-sm font-semibold text-[#9c2b2b]">No signature saved yet — draw or upload one below before approving.</p>
                )}
              </div>

              <div>
                <p className="rk-label">Draw your signature</p>
                <SignaturePad disabled={busy} onChange={setNewSignatureFile} />
              </div>

              <label className="block">
                <span className="rk-label">…or upload a signature image</span>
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
                  {savingSignature ? <Spinner sm /> : <><FiUploadCloud size={15} aria-hidden /> Save signature</>}
                </button>
                {profile?.has_signature ? (
                  confirmRemove ? (
                    <span className="inline-flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                      Remove your saved signature? Future approvals will ask you to add one again; past approvals keep their snapshots.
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

            <section className="rk-card space-y-4 p-5 sm:p-6" aria-label="Password and security">
              <div>
                <h2 className="font-sans text-base font-bold text-ink">Password and security</h2>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-mutedSlate">
                  Change the password for this account. You will use the new password the next time you sign in.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className="rk-label">Current password</span>
                  <input type="password" autoComplete="current-password" className={workflowInputClass} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} disabled={changingPassword} />
                </label>
                <label className="block">
                  <span className="rk-label">New password</span>
                  <input type="password" autoComplete="new-password" className={workflowInputClass} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} disabled={changingPassword} />
                </label>
                <label className="block">
                  <span className="rk-label">Confirm new password</span>
                  <input type="password" autoComplete="new-password" className={workflowInputClass} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} disabled={changingPassword} />
                </label>
              </div>
              <button type="button" className="rk-btn-primary" onClick={() => void savePassword()} disabled={changingPassword || busy}>
                {changingPassword ? <Spinner sm /> : <FiSave size={15} aria-hidden />} Update password
              </button>
              {passwordNotice ? <Notice tone={passwordNotice.tone} title="Password" message={passwordNotice.text} /> : null}
            </section>
          </div>
        )}
      </DashboardShell>
    </Layout>
  );
}
