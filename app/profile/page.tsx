'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  PenLine,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';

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
  panel: '/faculty/dashboard',
  department_head: '/department-head',
  dean: '/dean',
  admin: '/admin',
};

const cardClass = 'rounded-2xl border border-brandBorder bg-white p-5 shadow-rk sm:p-6';

function CardHeading({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brandNavy-50 text-brandNavy ring-1 ring-brandNavy-100">
          {icon}
        </span>
        <div>
          <h2 className="text-base font-bold text-ink">{title}</h2>
          {description ? <p className="mt-0.5 text-xs leading-5 text-mutedSlate">{description}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

function PasswordField({
  id,
  label,
  name,
  autoComplete,
  placeholder,
  value,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  name: string;
  autoComplete: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="rk-label">{label}</label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          required
          className={`${workflowInputClass} pr-11`}
        />
        <button
          type="button"
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          aria-controls={id}
          onClick={() => setVisible((open) => !open)}
          className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-mutedSlate transition hover:bg-brandNavy-50 hover:text-brandNavy"
        >
          {visible ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
        </button>
      </div>
    </div>
  );
}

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
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('');
  const canEditDepartment = activeRoles.includes('admin') || activeRoles.includes('dean');
  const departmentOptions = useDepartmentOptions(profile?.department);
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
    setEmail(profile.email || '');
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
      const saved = await updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        ...(email.trim() !== profile?.email && { email: email.trim() }),
        ...(canEditDepartment && department !== profile?.department && { department }),
      }).unwrap();
      setEmail(saved.email);
      setDepartment(saved.department || '');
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

  const busy = savingProfile || savingSignature || removingSignature;

  return (
    <Layout>
      <DashboardShell sidebar={sidebar} notificationsHref={notificationsHref} dashboardHref={dashboardHref}>
        <div className="mb-4">
          <Link
            href={dashboardHref}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brandNavy transition hover:underline"
          >
            <ArrowLeft size={15} aria-hidden /> Back to Dashboard
          </Link>
        </div>
        <DashboardHeader
          title="Profile"
          subtitle="Manage your personal information, digital signature, and account security."
        />

        {isLoading ? (
          <section className={cardClass} aria-label="Profile">
            <ActionSpinner label="Loading profile" />
          </section>
        ) : (
          <div className="space-y-6">
            <form
              className={cardClass}
              aria-label="Profile information"
              onSubmit={(event) => { event.preventDefault(); if (!busy) void saveProfile(); }}
            >
              <CardHeading
                icon={<UserRound size={18} aria-hidden />}
                title="Profile Information"
                description="Update your personal and contact details."
              />
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="profile-first-name" className="rk-label">First Name</label>
                  <input
                    id="profile-first-name"
                    name="first_name"
                    autoComplete="given-name"
                    className={workflowInputClass}
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    disabled={busy}
                  />
                </div>
                <div>
                  <label htmlFor="profile-last-name" className="rk-label">Last Name</label>
                  <input
                    id="profile-last-name"
                    name="last_name"
                    autoComplete="family-name"
                    className={workflowInputClass}
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    disabled={busy}
                  />
                </div>
                <div>
                  <label htmlFor="profile-email" className="rk-label">Email Address</label>
                  <input
                    id="profile-email"
                    className={workflowInputClass}
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={busy}
                  />
                </div>
                <div>
                  <label htmlFor="profile-department" className="rk-label">Department</label>
                  {canEditDepartment ? (
                    <select
                      id="profile-department"
                      name="department"
                      className={workflowInputClass}
                      value={department}
                      disabled={busy}
                      onChange={(event) => setDepartment(event.target.value)}
                    >
                      <option value="" disabled>Select department</option>
                      {departmentOptions.map((option) => (
                        <option value={option.value} key={option.value}>{option.label}</option>
                      ))}
                    </select>
                  ) : (
                    <>
                      <div className="relative">
                        <input
                          id="profile-department"
                          className={`${workflowInputClass} pr-10`}
                          value={profile?.department || 'Unassigned'}
                          disabled
                          readOnly
                        />
                        <Lock size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden />
                      </div>
                      <p className="rk-hint">Contact an administrator if your department needs to change.</p>
                    </>
                  )}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-mutedSlate">
                <span className="font-semibold text-ink">Roles:</span>
                {activeRoles.map((r) => (
                  <span key={r} className="rk-badge rk-badge--info">{ACCOUNT_TYPE_LABELS[r]}</span>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-brandBorder pt-5">
                {notice ? (
                  <div className="min-w-0 flex-1"><Notice tone={notice.tone} title="Profile" message={notice.text} /></div>
                ) : <span />}
                <div className="flex items-center gap-3">
                  {savingProfile ? <ActionSpinner label="Saving profile" /> : null}
                  <button type="submit" className="rk-btn-primary" disabled={busy}>
                    <Save size={15} aria-hidden /> Save Profile
                  </button>
                </div>
              </div>
            </form>

            <section className={cardClass} aria-label="Digital signature">
              <CardHeading
                icon={<PenLine size={18} aria-hidden />}
                title="Digital Signature"
                description="Applied to official defense forms when you approve future documents."
                action={(
                  <span className={`rk-badge ${profile?.has_signature ? 'rk-badge--success' : 'rk-badge--neutral'}`}>
                    {profile?.has_signature
                      ? <><CheckCircle2 size={12} aria-hidden /> Saved</>
                      : 'Not saved'}
                  </span>
                )}
              />
              <p className="mt-4 text-sm leading-6 text-mutedSlate">
                Draw your signature in the area below or upload a clear image of your signature.
                Updating it only affects future approvals; documents you have already signed stay unchanged.
              </p>

              {profile?.has_signature ? (
                <div className="mt-4 rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-mutedSlate">Current signature on file</p>
                    {previewUrl ? (
                      <button
                        type="button"
                        className="rk-link inline-flex items-center gap-1 !text-xs"
                        onClick={() => { URL.revokeObjectURL(previewUrl); setPreviewUrl(null); }}
                      >
                        <EyeOff size={13} aria-hidden /> Hide signature
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="rk-btn-secondary rk-btn-sm"
                        onClick={() => void loadPreview()}
                        disabled={previewLoading}
                      >
                        {previewLoading ? <Spinner sm /> : <><Eye size={14} aria-hidden /> View saved signature</>}
                      </button>
                    )}
                  </div>
                  {previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={previewUrl} alt="Your saved signature" className="mt-3 max-h-28 rounded-lg border border-brandBorder bg-white object-contain p-2" />
                  ) : null}
                </div>
              ) : null}

              <div className="mt-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-ink">Signature area</span>
                  <span className="text-xs text-mutedSlate">Draw a new signature</span>
                </div>
                <SignaturePad disabled={busy} onChange={setNewSignatureFile} hint="Draw with your mouse, pen, or pointer." />
              </div>

              <div className="mt-4">
                <label htmlFor="profile-signature-upload" className="rk-label">Upload Signature</label>
                <div className="rounded-xl border border-dashed border-brandBorder bg-brandSurface/50 p-3">
                  <input
                    id="profile-signature-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/gif,image/webp"
                    className="block w-full text-xs text-mutedSlate file:mr-3 file:rounded-md file:border-0 file:bg-brandNavy-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brandNavy hover:file:bg-brandNavy-100"
                    disabled={busy}
                    onChange={(event) => setNewSignatureFile(event.target.files?.[0] ?? null)}
                  />
                  <p className="mt-2 text-[11px] text-mutedSlate">
                    PNG, JPG, GIF, or WebP up to 5 MB.
                    {newSignatureFile ? ` Selected: ${newSignatureFile.name}` : ' Draw above or choose an image file.'}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-brandBorder pt-5">
                {profile?.has_signature ? (
                  confirmRemove ? (
                    <span className="inline-flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                      Remove your signature? Past approvals stay unchanged.
                      <button type="button" className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60" onClick={() => void removeSignature()} disabled={busy}>
                        Confirm removal
                      </button>
                      <button type="button" className="rk-btn-secondary rk-btn-sm" onClick={() => setConfirmRemove(false)}>
                        Keep signature
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="rk-btn-danger-outline rk-btn-sm" onClick={() => setConfirmRemove(true)} disabled={busy}>
                      <Trash2 size={14} aria-hidden /> Remove signature
                    </button>
                  )
                ) : null}
                <button
                  type="button"
                  className="rk-btn-primary ml-auto"
                  onClick={() => void saveSignature()}
                  disabled={busy || !newSignatureFile}
                >
                  {savingSignature ? <Spinner sm className="text-current" /> : <><Upload size={15} aria-hidden /> Save Signature</>}
                </button>
              </div>
              {signatureNotice ? (
                <div className="mt-4"><Notice tone={signatureNotice.tone} title="Signature" message={signatureNotice.text} /></div>
              ) : null}
            </section>

            <form
              className={cardClass}
              aria-label="Change password"
              onSubmit={(event) => { event.preventDefault(); if (!changingPassword && !busy) void savePassword(); }}
            >
              <CardHeading
                icon={<ShieldCheck size={18} aria-hidden />}
                title="Change Password"
                description="Use a strong password that you do not use for other accounts."
              />
              <div className="mt-5 grid gap-4 lg:grid-cols-3">
                <PasswordField
                  id="profile-current-password"
                  label="Current Password"
                  name="current_password"
                  autoComplete="current-password"
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={setCurrentPassword}
                  disabled={changingPassword}
                />
                <PasswordField
                  id="profile-new-password"
                  label="New Password"
                  name="new_password"
                  autoComplete="new-password"
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={setNewPassword}
                  disabled={changingPassword}
                />
                <PasswordField
                  id="profile-confirm-password"
                  label="Confirm Password"
                  name="re_new_password"
                  autoComplete="new-password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  disabled={changingPassword}
                />
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-brandBorder pt-5">
                {passwordNotice ? (
                  <div className="min-w-0 flex-1"><Notice tone={passwordNotice.tone} title="Password" message={passwordNotice.text} /></div>
                ) : <span />}
                <button type="submit" className="rk-btn-primary" disabled={changingPassword || busy}>
                  {changingPassword ? <Spinner sm className="text-current" /> : <KeyRound size={15} aria-hidden />} Update Password
                </button>
              </div>
            </form>
          </div>
        )}
      </DashboardShell>
    </Layout>
  );
}
