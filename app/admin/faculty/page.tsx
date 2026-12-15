'use client';

import { useMemo, useState } from 'react';
import { Link2, Pencil, Plus, Save, Trash2, Users, X } from 'lucide-react';

import Sidebar from '@/components/common/admin/Sidebar';
import { EmptyState, Notice } from '@/components/common/Feedback';
import ConfirmationModal from '@/components/common/workflow/ConfirmationModal';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import DataTable from '@/components/common/workflow/DataTable';
import Panel from '@/components/common/workflow/Panel';
import Spinner from '@/components/common/Spinner';
import { useDepartmentOptions } from '@/hooks';
import {
  useGetAdminFacultyQuery,
  useCreateFacultyMutation,
  useUpdateFacultyMutation,
  useDeleteFacultyMutation,
  useListUsersQuery,
  normalizeAccountType,
} from '@/redux/features/authApiSlice';

type FacultyForm = {
  facultyID?: number;
  name: string;
  title: string;
  department: string;
  user: string; // '' means unlink
};

const emptyForm: FacultyForm = { name: '', title: '', department: '', user: '' };

export default function AdminFacultyPage() {
  const { data: faculty = [], isLoading, isError, refetch, isFetching } = useGetAdminFacultyQuery();
  const { data: users = [] } = useListUsersQuery();
  const [createFaculty, { isLoading: creating }] = useCreateFacultyMutation();
  const [updateFaculty, { isLoading: updating }] = useUpdateFacultyMutation();
  const [deleteFaculty, { isLoading: deleting }] = useDeleteFacultyMutation();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FacultyForm>(emptyForm);
  const departmentOptions = useDepartmentOptions(form.department);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ facultyID: number; name: string } | null>(null);

  const usersById = useMemo(() => {
    const m = new Map<string, any>();
    users.forEach((u: any) => m.set(String(u.userID), u));
    return m;
  }, [users]);

  const openCreate = () => {
    setForm(emptyForm);
    setError(null);
    setOpen(true);
  };

  const openEdit = (f: any) => {
    setForm({
      facultyID: f.facultyID,
      name: f.name || '',
      title: f.title || '',
      department: f.department || '',
      user: f.user == null ? '' : String(f.user),
    });
    setError(null);
    setOpen(true);
  };

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const payload = {
      name: form.name,
      title: form.title,
      department: form.department,
      user: form.user === '' ? null : Number(form.user),
    };
    try {
      if (form.facultyID) {
        await updateFaculty({ facultyID: form.facultyID, data: payload as any }).unwrap();
      } else {
        await createFaculty(payload as any).unwrap();
      }
      setOpen(false);
      refetch();
    } catch (err: any) {
      setError(err?.data?.error || 'Unable to save adviser/panel record.');
    }
  };

  const onDelete = async () => {
    if (!pendingDelete) return;
    setError(null);
    try {
      await deleteFaculty(pendingDelete.facultyID).unwrap();
      setPendingDelete(null);
      refetch();
    } catch (err: any) {
      setError(err?.data?.error || 'Unable to delete adviser/panel record.');
    }
  };

  const linkedUser = form.user ? usersById.get(String(form.user)) : null;
  const busy = creating || updating || deleting;

  return (
    <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin">
      <DashboardHeader
        eyebrow="Administration"
        title="Adviser / Panel Links"
        subtitle="Manage adviser and panel records used in nominations and defenses, and link each record to a Panel / Adviser login account so assigned reviews appear in the Panel workspace."
      >
        <button type="button" onClick={openCreate} className="rk-btn-amber">
          <Plus size={16} aria-hidden /> Add Adviser / Panel
        </button>
      </DashboardHeader>

      <div className="mb-6 flex items-start gap-3 rounded-xl border border-brandNavy-100 bg-brandNavy-50/60 px-4 py-3.5">
        <Users size={17} className="mt-0.5 shrink-0 text-brandNavy" aria-hidden />
        <div>
          <p className="text-sm font-bold text-brandNavy">How Adviser / Panel accounts get assignments</p>
          <p className="mt-1 text-xs leading-5 text-brandNavy/80">
            Creating a <strong>Panel / Adviser</strong> account automatically adds that name to the nomination and defense
            roster. You can refine the title here, or link an older manually created roster record. Assignments as
            adviser, chair, or panel member then appear in the account’s Panel queue.
          </p>
        </div>
      </div>

      {error && !open && (
        <div className="mb-6">
          <Notice tone="error" title="Action needed" message={error} />
        </div>
      )}

      <Panel
        title={
          <span className="flex items-center gap-2">
            <Users size={16} className="text-brandNavy" aria-hidden /> Adviser / Panel records
          </span>
        }
        description={`${faculty.length} record(s)${isFetching ? ' · refreshing…' : ''}`}
        padded={false}
      >
        <div className="p-5 sm:p-6">
          {isLoading ? (
            <div className="space-y-3" role="status" aria-label="Loading adviser and panel records">
              <div className="rk-skeleton h-12 w-full" />
              <div className="rk-skeleton h-12 w-full" />
              <div className="rk-skeleton h-12 w-2/3" />
            </div>
          ) : isError ? (
            <Notice tone="error" title="Unable to load adviser / panel records." message="Admin access is required." onRetry={() => void refetch()} />
          ) : faculty.length === 0 ? (
            <EmptyState
              title="No adviser / panel records yet"
              description="Add records and link them to Adviser / Panel login accounts."
              action={
                <button type="button" onClick={openCreate} className="rk-btn-primary rk-btn-sm">
                  <Plus size={14} aria-hidden /> Add record
                </button>
              }
            />
          ) : (
            <DataTable headers={['Adviser / Panel', 'Department / Title', 'Linked account', 'Actions']} caption="Adviser and panel records">
              {faculty.map((f: any) => {
                const linked = f.user ? usersById.get(String(f.user)) : null;
                const isSuper = Boolean(linked?.is_superuser);
                const isPanel = Boolean(linked && (linked.is_faculty || linked.is_panel));
                const isAdmin = Boolean(linked && (linked.is_staff || linked.is_superuser));
                return (
                  <tr key={f.facultyID}>
                    <td>
                      <p className="font-semibold text-ink">{f.name}</p>
                      <p className="rk-id mt-0.5">ID #{f.facultyID}</p>
                    </td>
                    <td>
                      <p className="text-[13px] text-ink">{f.department || <span className="text-mutedSlate/70">No department</span>}</p>
                      <p className="mt-0.5 text-xs text-mutedSlate">{f.title || '—'}</p>
                    </td>
                    <td>
                      {f.user ? (
                        <div>
                          <div className="flex items-center gap-1.5">
                            <Link2 className="shrink-0 text-success" size={14} aria-hidden />
                            <span className="text-[13px] font-semibold text-ink">{f.user_name || f.user_email || `User #${f.user}`}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-mutedSlate">{f.user_email}</p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {isSuper ? <span className="rk-badge !bg-brandNavy !text-white !ring-brandNavy">Superadmin</span> : null}
                            {isAdmin && !isSuper ? <span className="rk-badge rk-badge--info">Admin</span> : null}
                            {isPanel && !isAdmin ? <span className="rk-badge rk-badge--gold">Panel / Adviser (assignment-based)</span> : null}
                            {!isPanel && !isAdmin ? <span className="rk-badge rk-badge--danger">Not a Panel / Adviser reviewer account</span> : null}
                          </div>
                        </div>
                      ) : (
                        <span className="text-sm text-mutedSlate/70">Not linked</span>
                      )}
                    </td>
                    <td className="text-right">
                      <div className="inline-flex gap-2">
                        <button type="button" onClick={() => openEdit(f)} className="rk-btn-secondary rk-btn-sm">
                          <Pencil size={13} aria-hidden /> Edit / Link
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete({ facultyID: f.facultyID, name: f.name })}
                          disabled={busy}
                          className="rk-btn-danger-outline rk-btn-sm disabled:opacity-50"
                        >
                          <Trash2 size={13} aria-hidden /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </DataTable>
          )}
        </div>
      </Panel>

      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-brandNavy/50 p-4 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="faculty-modal-title">
          <div className="rk-scroll max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-rk-lg">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-brandBorder bg-brandSurface/60 px-5 py-4 sm:px-6">
              <div>
                <h2 id="faculty-modal-title" className="font-sans text-base font-bold text-ink">{form.facultyID ? 'Edit Adviser / Panel & link account' : 'Add Adviser / Panel record'}</h2>
                <p className="mt-0.5 text-xs text-mutedSlate">Records are used for adviser / panel selection and assignment.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} disabled={busy} aria-label="Close" className="rounded-lg p-2 text-mutedSlate transition hover:bg-white hover:text-ink disabled:opacity-50">
                <X size={19} aria-hidden />
              </button>
            </div>

            <form onSubmit={onSave} className="space-y-5 p-5 sm:p-6">
              {error && <Notice tone="error" title="Could not save this record." message={error} />}

              <div>
                <label htmlFor="f-name" className="rk-label">Name <span className="text-danger" aria-hidden="true">*</span></label>
                <input id="f-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required className="rk-input" placeholder="Full name as shown in forms" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="f-title" className="rk-label">Title</label>
                  <input id="f-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="rk-input" placeholder="e.g. Professor" />
                </div>
                <div>
                  <label htmlFor="f-dept" className="rk-label">Department</label>
                  <select id="f-dept" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="rk-input">
                    <option value="">Select department</option>
                    {departmentOptions.map((item) => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="f-user" className="rk-label">Linked login account (Panel / Adviser)</label>
                <select id="f-user" value={form.user} onChange={(e) => setForm({ ...form, user: e.target.value })} className="rk-input">
                  <option value="">— Not linked —</option>
                  {users.map((u: any) => {
                    const id = String(u.userID);
                    const type = normalizeAccountType(u.role || u.account_type) === 'superadmin'
                      ? 'Superadmin'
                      : normalizeAccountType(u.role || u.account_type) === 'admin' || u.is_staff
                        ? 'Admin'
                        : u.is_faculty || normalizeAccountType(u.role || u.account_type) === 'panel'
                          ? 'Panel / Adviser'
                          : 'Student';
                    return (
                      <option key={id} value={id}>
                        {`${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email} ({u.email}) — {type}
                      </option>
                    );
                  })}
                </select>
                {form.user && linkedUser && !(linkedUser.is_faculty || linkedUser.is_staff || linkedUser.is_superuser) && (
                  <p className="rk-hint font-medium text-[#7c4a08]">This user is not a Panel / Adviser account. Change the role to <strong>Panel / Adviser</strong> in Accounts &amp; Privileged Access so assignment-based adviser / panelist / chair access works.</p>
                )}
                {form.user && linkedUser && (linkedUser.is_faculty || linkedUser.is_staff || linkedUser.is_superuser) && (
                  <p className="rk-hint font-medium text-[#0c5c3f]">This account can receive assignments. Normal adviser / panelist / chair workflows should use a <strong>Panel / Adviser</strong> account.</p>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-brandBorder pt-5">
                <button type="button" onClick={() => setOpen(false)} disabled={busy} className="rk-btn-secondary disabled:opacity-50">Cancel</button>
                <button type="submit" disabled={busy} className="rk-btn-amber disabled:opacity-60">
                  {busy ? <><Spinner sm /> Saving…</> : <><Save size={16} aria-hidden /> Save record</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationModal
        open={Boolean(pendingDelete)}
        title="Delete this adviser / panel record?"
        message={(
          <>
            <strong className="text-ink">{pendingDelete?.name}</strong> will be removed from adviser and panel
            selection. This does not delete the linked login account.
          </>
        )}
        confirmLabel="Yes, delete record"
        danger
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void onDelete()}
      />
    </DashboardShell>
  );
}
