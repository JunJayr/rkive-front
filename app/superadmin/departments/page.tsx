'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'react-toastify';
import { Building2, Pencil, Plus, Save, Trash2, UserPlus, Users } from 'lucide-react';

import Sidebar from '@/components/common/superadmin/Sidebar';
import { EmptyState, StatusBadge } from '@/components/common/Feedback';
import ConfirmationModal from '@/components/common/workflow/ConfirmationModal';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import DataTable from '@/components/common/workflow/DataTable';
import Panel from '@/components/common/workflow/Panel';
import {
  useGetDepartmentsQuery,
  useCreateDepartmentMutation,
  useUpdateDepartmentMutation,
  useDeleteDepartmentMutation,
  useListUsersQuery,
  useAddUserMutation,
} from '@/redux/features/authApiSlice';

function messageOf(error: unknown): string {
  const data = (error as { data?: { error?: string } })?.data;
  return data?.error || 'Unable to complete the request.';
}

export default function SuperadminDepartmentsPage() {
  const { data: departments = [], isLoading } = useGetDepartmentsQuery();
  const { data: users = [] } = useListUsersQuery();
  const [createDepartment, { isLoading: creatingDepartment }] = useCreateDepartmentMutation();
  const [updateDepartment, { isLoading: updatingDepartment }] = useUpdateDepartmentMutation();
  const [deleteDepartment, { isLoading: deletingDepartment }] = useDeleteDepartmentMutation();
  const [addUser, { isLoading: creatingHead }] = useAddUserMutation();

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | ''>('');
  const [head, setHead] = useState({ first_name: '', last_name: '', email: '', password: '', repassword: '' });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState({ name: '', code: '' });
  const [pendingDelete, setPendingDelete] = useState<{ department_id: number; name: string } | null>(null);

  const heads = users.filter((user: any) =>
    user.account_type === 'department_head' || user.is_department_head || user.is_headdept
  );
  const selectedDepartment = departments.find((department) => department.department_id === selectedDepartmentId);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await createDepartment({ name, code }).unwrap();
      setName('');
      setCode('');
      toast.success('Department created.');
    } catch (error) {
      toast.error(messageOf(error));
    }
  };

  const startEdit = (department: { department_id: number; name: string; code: string }) => {
    setEditingId(department.department_id);
    setEditDraft({ name: department.name, code: department.code });
  };

  const saveEdit = async (departmentId: number) => {
    try {
      await updateDepartment({ departmentID: departmentId, data: editDraft }).unwrap();
      setEditingId(null);
      toast.success('Department updated.');
    } catch (error) {
      toast.error(messageOf(error));
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    try {
      await deleteDepartment(pendingDelete.department_id).unwrap();
      if (selectedDepartmentId === pendingDelete.department_id) setSelectedDepartmentId('');
      setPendingDelete(null);
      toast.success('Department deleted.');
    } catch (error) {
      toast.error(messageOf(error));
    }
  };

  const createHead = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedDepartment) {
      toast.error('Select a department first.');
      return;
    }
    try {
      await addUser({
        ...head,
        account_type: 'department_head',
        department: selectedDepartment.name,
        is_active: true,
      }).unwrap();
      setHead({ first_name: '', last_name: '', email: '', password: '', repassword: '' });
      toast.success('Department Head account created.');
    } catch (error) {
      toast.error(messageOf(error));
    }
  };

  return (
    <DashboardShell sidebar={<Sidebar />} notificationsHref="/superadmin#notifications" dashboardHref="/superadmin" maxWidth="max-w-6xl">
      <DashboardHeader
        eyebrow="System owner"
        title="Departments & Department Heads"
        subtitle="Departments are the scope used for panel assignment and routine account creation. Department Heads can create Panel / Adviser and Student accounts in their own department only; privileged role grants remain Superadmin-only."
      />

      {isLoading ? (
        <div className="mb-6 space-y-3" role="status" aria-label="Loading departments">
          <div className="rk-skeleton h-56 w-full" />
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
          <Panel
            title={
              <span className="flex items-center gap-2">
                <Building2 size={16} className="text-brandNavy" aria-hidden /> Departments
              </span>
            }
            description="Create and maintain the department registry."
          >
            <form onSubmit={create} className="grid items-end gap-3 sm:grid-cols-[1fr_140px_auto]">
              <div>
                <label htmlFor="dept-name" className="rk-label">Department name</label>
                <input id="dept-name" value={name} onChange={(event) => setName(event.target.value)} required placeholder="Department name" className="rk-input" />
              </div>
              <div>
                <label htmlFor="dept-code" className="rk-label">Code</label>
                <input id="dept-code" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Code" className="rk-input" />
              </div>
              <button type="submit" disabled={creatingDepartment} className="rk-btn-primary disabled:opacity-50">
                <Plus size={16} aria-hidden /> Add
              </button>
            </form>

            <div className="mt-5 divide-y divide-brandBorder/70">
              {departments.map((department) => (
                <div key={department.department_id} className="flex flex-wrap items-center gap-3 py-3">
                  {editingId === department.department_id ? (
                    <>
                      <div className="min-w-44 flex-1">
                        <label htmlFor={`dept-edit-name-${department.department_id}`} className="rk-label">Name</label>
                        <input id={`dept-edit-name-${department.department_id}`} value={editDraft.name} onChange={(event) => setEditDraft({ ...editDraft, name: event.target.value })} className="rk-input" />
                      </div>
                      <div className="w-28">
                        <label htmlFor={`dept-edit-code-${department.department_id}`} className="rk-label">Code</label>
                        <input id={`dept-edit-code-${department.department_id}`} value={editDraft.code} onChange={(event) => setEditDraft({ ...editDraft, code: event.target.value })} className="rk-input" />
                      </div>
                      <button type="button" onClick={() => void saveEdit(department.department_id)} disabled={updatingDepartment} className="rk-btn-success rk-btn-sm self-end disabled:opacity-50">Save</button>
                      <button type="button" onClick={() => setEditingId(null)} className="rk-btn-secondary rk-btn-sm self-end">Cancel</button>
                    </>
                  ) : (
                    <>
                      <div className="min-w-44 flex-1">
                        <p className="text-sm font-bold text-ink">{department.name}</p>
                        <p className="mt-0.5 text-xs text-mutedSlate">{department.code || 'No code'}</p>
                      </div>
                      <button type="button" onClick={() => startEdit(department)} className="rk-btn-secondary rk-btn-sm">
                        <Pencil size={13} aria-hidden /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete({ department_id: department.department_id, name: department.name })}
                        disabled={deletingDepartment}
                        aria-label={`Delete ${department.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-danger transition hover:bg-danger/10 disabled:opacity-50"
                      >
                        <Trash2 size={15} aria-hidden />
                      </button>
                    </>
                  )}
                </div>
              ))}
              {!departments.length && (
                <p className="py-8 text-center text-sm text-mutedSlate">No departments yet. Add one above.</p>
              )}
            </div>
          </Panel>

          <Panel
            title={
              <span className="flex items-center gap-2">
                <UserPlus size={16} className="text-brandNavy" aria-hidden /> Create Department Head
              </span>
            }
            description="Scoped to one department."
          >
            <form onSubmit={createHead} className="space-y-4">
              <div>
                <label htmlFor="head-department" className="rk-label">Department <span className="text-danger" aria-hidden="true">*</span></label>
                <select id="head-department" value={selectedDepartmentId} onChange={(event) => setSelectedDepartmentId(event.target.value ? Number(event.target.value) : '')} required className="rk-input">
                  <option value="">Select department</option>
                  {departments.map((department) => <option key={department.department_id} value={department.department_id}>{department.name}</option>)}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="head-first" className="rk-label">First name</label>
                  <input id="head-first" value={head.first_name} onChange={(event) => setHead({ ...head, first_name: event.target.value })} required placeholder="First name" className="rk-input" />
                </div>
                <div>
                  <label htmlFor="head-last" className="rk-label">Last name</label>
                  <input id="head-last" value={head.last_name} onChange={(event) => setHead({ ...head, last_name: event.target.value })} required placeholder="Last name" className="rk-input" />
                </div>
              </div>
              <div>
                <label htmlFor="head-email" className="rk-label">Email address</label>
                <input id="head-email" value={head.email} onChange={(event) => setHead({ ...head, email: event.target.value })} required type="email" placeholder="Email address" className="rk-input" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="head-password" className="rk-label">Password</label>
                  <input id="head-password" value={head.password} onChange={(event) => setHead({ ...head, password: event.target.value })} required type="password" placeholder="Password" className="rk-input" />
                </div>
                <div>
                  <label htmlFor="head-repassword" className="rk-label">Confirm password</label>
                  <input id="head-repassword" value={head.repassword} onChange={(event) => setHead({ ...head, repassword: event.target.value })} required type="password" placeholder="Confirm password" className="rk-input" />
                </div>
              </div>
              <button type="submit" disabled={creatingHead || !selectedDepartment} className="rk-btn-amber w-full disabled:opacity-50">
                <Save size={16} aria-hidden /> {creatingHead ? 'Creating…' : 'Create Department Head'}
              </button>
              <p className="text-xs leading-5 text-mutedSlate">
                The account receives <code className="rounded bg-brandSurface px-1 py-0.5 font-mono text-[11px] ring-1 ring-brandBorder">department_head</code> access and is bound to {selectedDepartment ? selectedDepartment.name : 'the selected department'}.
              </p>
            </form>
          </Panel>
        </div>
      )}

      <Panel
        className="mt-6"
        padded={false}
        title={
          <span className="flex items-center gap-2">
            <Users size={16} className="text-brandNavy" aria-hidden /> Current Department Heads
            <span className="rounded-md bg-brandSurface px-2 py-0.5 text-xs font-semibold text-mutedSlate ring-1 ring-brandBorder">{heads.length}</span>
          </span>
        }
      >
        <div className="p-5 sm:p-6">
          {heads.length === 0 ? (
            <EmptyState title="No Department Head accounts found" description="Create a Department Head account above to get started." />
          ) : (
            <DataTable headers={['Name', 'Email', 'Department', 'Status']} caption="Current Department Heads">
              {heads.map((user: any) => (
                <tr key={user.userID}>
                  <td className="font-semibold text-ink">{user.first_name} {user.last_name}</td>
                  <td className="text-[13px] text-mutedSlate">{user.email}</td>
                  <td className="text-[13px] text-mutedSlate">{user.department || '—'}</td>
                  <td><StatusBadge status={user.is_active ? 'active' : 'inactive'} /></td>
                </tr>
              ))}
            </DataTable>
          )}
        </div>
      </Panel>

      <ConfirmationModal
        open={Boolean(pendingDelete)}
        title="Delete this department?"
        message={(
          <>
            <strong className="text-ink">{pendingDelete?.name}</strong> will be removed from the department
            registry. Existing user department labels are not changed.
          </>
        )}
        confirmLabel="Yes, delete department"
        danger
        busy={deletingDepartment}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void remove()}
      />
    </DashboardShell>
  );
}
