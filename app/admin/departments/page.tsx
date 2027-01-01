'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'react-toastify';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import Sidebar from '@/components/common/admin/Sidebar';
import { Notice } from '@/components/common/Feedback';
import ConfirmationModal from '@/components/common/workflow/ConfirmationModal';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';
import {
  useGetDepartmentsQuery, useCreateDepartmentMutation,
  useUpdateDepartmentMutation, useDeleteDepartmentMutation,
} from '@/redux/features/authApiSlice';

function messageOf(error: unknown) {
  return (error as { data?: { error?: string } })?.data?.error || 'Unable to complete the request.';
}

export default function AdminDepartmentsPage() {
  const { data: departments = [], isLoading, isError, refetch } = useGetDepartmentsQuery();
  const [createDepartment, { isLoading: creating }] = useCreateDepartmentMutation();
  const [updateDepartment, { isLoading: updating }] = useUpdateDepartmentMutation();
  const [deleteDepartment, { isLoading: deleting }] = useDeleteDepartmentMutation();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ department_id: number; name: string } | null>(null);

  async function save(event: FormEvent<HTMLFormElement>, id?: number) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const data = { name: String(values.get('name')).trim(), code: String(values.get('code')).trim() };
    if (!data.name) return toast.error('Enter a department name.');
    try {
      if (id === undefined) {
        await createDepartment(data).unwrap();
        form.reset();
        toast.success('Department created.');
      } else {
        await updateDepartment({ departmentID: id, data }).unwrap();
        setEditingId(null);
        toast.success('Department updated.');
      }
    } catch (error) {
      toast.error(messageOf(error));
    }
  }

  async function remove() {
    if (!pendingDelete) return;
    try {
      await deleteDepartment(pendingDelete.department_id).unwrap();
      setPendingDelete(null);
      toast.success('Department deleted.');
    } catch (error) {
      toast.error(messageOf(error));
    }
  }

  return (
    <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin">
      <DashboardHeader title="Departments" subtitle="Add departments and maintain their names and codes." />
      <Panel ariaLabel="Department registry">
        <form onSubmit={save} className="grid items-end gap-3 sm:grid-cols-[1fr_140px_auto]">
          <label><span className="rk-label">Department name</span>
            <input name="name" required className="rk-input" disabled={creating} />
          </label>
          <label><span className="rk-label">Code</span>
            <input name="code" className="rk-input" disabled={creating} />
          </label>
          <button type="submit" disabled={creating} className="rk-btn-primary">
            <Plus size={16} aria-hidden /> Add department
          </button>
        </form>
        <div className="mt-6 divide-y divide-brandBorder border-t border-brandBorder">
          {isLoading ? <div className="rk-skeleton h-56" role="status" aria-label="Loading departments" />
            : isError ? <Notice tone="error" title="Could not load departments." onRetry={refetch} />
            : !departments.length ? <p className="py-8 text-center text-mutedSlate">No departments yet.</p>
            : departments.map(({ department_id: id, name, code }) => editingId === id ? (
              <form key={id} onSubmit={event => save(event, id)} className="flex flex-wrap items-end gap-3 py-4">
                <label className="min-w-44 flex-1"><span className="rk-label">Name</span>
                  <input name="name" defaultValue={name} required className="rk-input" />
                </label>
                <label className="w-28"><span className="rk-label">Code</span>
                  <input name="code" defaultValue={code} className="rk-input" />
                </label>
                <button disabled={updating} className="rk-btn-primary">Save</button>
                <button type="button" disabled={updating} onClick={() => setEditingId(null)} className="rk-btn-secondary">Cancel</button>
              </form>
            ) : (
              <div key={id} className="flex flex-wrap items-center gap-3 py-4">
                <div className="min-w-44 flex-1">
                  <p className="font-semibold">{name}</p>
                  <p className="text-sm text-mutedSlate">{code || 'No code'}</p>
                </div>
                <button disabled={updating} onClick={() => setEditingId(id)} className="rk-btn-secondary rk-btn-sm">
                  <Pencil size={13} aria-hidden /> Edit
                </button>
                <button onClick={() => setPendingDelete({ department_id: id, name })} disabled={deleting}
                  aria-label={`Delete ${name}`} className="rounded-md p-2 text-danger hover:bg-danger/10">
                  <Trash2 size={15} aria-hidden />
                </button>
              </div>
            ))}
        </div>
      </Panel>
      <ConfirmationModal open={Boolean(pendingDelete)} title="Delete this department?"
        message={<><strong>{pendingDelete?.name}</strong> will be removed from the department registry. Existing user department labels are not changed.</>}
        confirmLabel="Yes, delete department" danger busy={deleting}
        onCancel={() => setPendingDelete(null)} onConfirm={remove} />
    </DashboardShell>
  );
}
