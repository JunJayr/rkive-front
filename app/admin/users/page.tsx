'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FiCheckCircle,
  FiDownload,
  FiFileText,
  FiMail,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSearch,
  FiShield,
  FiTrash2,
  FiUploadCloud,
  FiX,
} from 'react-icons/fi';

import Footer from '@/components/common/Footer';
import {
  ActionSpinner,
  EmptyState,
  Notice,
  StatusBadge,
} from '@/components/common/Feedback';
import Sidebar from '@/components/common/admin/Sidebar';
import {
  accountDisplayName,
  accountReviewInfo,
  resolveAccountRole,
  ROLE_BADGE_CLASSES,
} from '@/components/common/admin/accountDirectory';
import { useDepartmentOptions } from '@/hooks';
import {
  ACCOUNT_TYPE_LABELS,
  useAddUserMutation,
  useBulkDeleteAccountsMutation,
  useGetUserProfileQuery,
  useImportAccountsMutation,
  useLazyGetAccountTemplateQuery,
  useListUsersQuery,
  usePreviewAccountImportMutation,
  useRevokeUserRoleMutation,
  useSendAccountActivationMutation,
  useUpdateUserMutation,
  type AccountImportResult,
  type AccountType,
  type AddUserInput,
  type RoleAssignmentRecord,
} from '@/redux/features/authApiSlice';

const ALL_ROLES: AccountType[] = ['student', 'panel', 'department_head', 'dean', 'admin'];
// Admin-only page. The backend restricts Dean creation/assignment to
// Admins; Department Heads cannot grant privileged roles.
const CREATABLE_ROLES: AccountType[] = ['student', 'panel', 'department_head', 'dean', 'admin'];

const ROLE_DESCRIPTIONS: Record<AccountType, string> = {
  student: 'Research group workspace: applications, progress, manuscript submission, repository.',
  panel: 'Academic reviewer: adviser, chair, panelist and scoring. Added to the nomination roster automatically.',
  department_head: 'Own department only: scoped accounts, panel assignment, scheduling and clearance.',
  dean: 'Final defense approver only (provisioned by an Admin).',
  admin: 'System administration: accounts, departments, documents and configuration. No academic approval authority.',
};

type NoticeState = { tone: 'success' | 'warning' | 'error'; text: string };

type AccountUser = {
  userID: string;
  first_name: string;
  last_name: string;
  email: string;
  department?: string;
  program_scope?: string[];
  is_active: boolean;
  is_staff?: boolean;
  is_superuser?: boolean;
  is_dean?: boolean;
  is_headdept?: boolean;
  is_department_head?: boolean;
  is_faculty?: boolean;
  is_student?: boolean;
  account_type?: AccountType;
  role?: AccountType;
  roles?: AccountType[];
  role_details?: RoleAssignmentRecord[];
  role_label?: string;
  role_needs_review?: boolean;
  registration_status?: string;
  registration_legacy_exempt?: boolean;
};

function errorMessage(error: unknown): string {
  const data = (error as { data?: unknown })?.data;
  if (!data) return 'Something went wrong. Please try again.';
  if (typeof data === 'string') return data;
  if (typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (typeof record.error === 'string') return record.error;
    if (Array.isArray(record.errors)) return record.errors.join(' ');
    if (typeof record.detail === 'string') return record.detail;
  }
  return 'The request could not be completed.';
}

function resolveRole(user: AccountUser): AccountType {
  // Canonical resolution lives in accountDirectory.ts (shared/tested).
  return resolveAccountRole(user);
}

const FACULTY_ROLE_OPTIONS: AccountType[] = ['panel', 'department_head', 'dean'];
const ROLE_PRIORITY: AccountType[] = ['dean', 'department_head', 'panel'];

function accountRoleList(user: AccountUser): AccountType[] {
  if (Array.isArray(user.roles)) return user.roles;
  return [resolveRole(user)];
}

function toLocalDateTimeInput(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toIsoOrNull(value?: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function isExclusiveAccountRole(roles: AccountType[]): boolean {
  return roles.length === 1 && (roles[0] === 'student' || roles[0] === 'admin');
}

function RoleBadge({ user }: { user: AccountUser }) {
  const roles = accountRoleList(user);
  if (!roles.length) {
    return <span className="rk-badge rk-badge--neutral">No active role</span>;
  }
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {roles.map((role) => (
        <span key={role} className={`rk-badge ${ROLE_BADGE_CLASSES[role]}`}>
          {role === resolveRole(user) && user.role_label && roles.length === 1
            ? user.role_label
            : ACCOUNT_TYPE_LABELS[role]}
        </span>
      ))}
    </span>
  );
}

function ReviewBadge({ user }: { user: AccountUser }) {
  const review = accountReviewInfo(user);
  if (!review.badge) return <span className="text-xs text-mutedSlate">—</span>;
  return <span className={`rk-badge rk-badge--${review.badge}`}>{review.label}</span>;
}

export default function AdminUsersPage() {
  const { data: profile } = useGetUserProfileQuery();

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<AccountType | ''>('');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive' | ''>('');

  // Debounce the server-side search so typing does not fire a request per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const filters = useMemo(() => ({
    search: search.trim(),
    role: role || undefined,
    department: department || undefined,
    status: status || undefined,
  }), [search, role, department, status]);

  const {
    data: users = [],
    isLoading: usersLoading,
    isFetching: usersFetching,
    isError: usersError,
    refetch: refetchUsers,
  } = useListUsersQuery(filters);

  const [addUser, { isLoading: creating }] = useAddUserMutation();
  const [updateUser, { isLoading: savingAccess }] = useUpdateUserMutation();
  const [revokeUserRole] = useRevokeUserRoleMutation();
  const [bulkDelete, { isLoading: bulkDeleting }] = useBulkDeleteAccountsMutation();
  const [sendActivation, { isLoading: sendingActivation }] = useSendAccountActivationMutation();
  const [pageNotice, setPageNotice] = useState<NoticeState | null>(null);

  const [createForm, setCreateForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    roles: ['student'] as AccountType[],
    expiries: {} as Record<string, string>,
    department: profile?.department || '',
    password: '',
    repassword: '',
    activation_required: true,
  });
  const [createNotice, setCreateNotice] = useState<NoticeState | null>(null);

  const [importFile, setImportFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState<AccountImportResult | null>(null);
  const [importNotice, setImportNotice] = useState<NoticeState | null>(null);
  const [getTemplate, { isFetching: downloadingTemplate }] = useLazyGetAccountTemplateQuery();
  const [previewImport, { isLoading: previewing }] = usePreviewAccountImportMutation();
  const [commitImport, { isLoading: importing }] = useImportAccountsMutation();

  const [selectedUser, setSelectedUser] = useState<AccountUser | null>(null);
  const [editRoles, setEditRoles] = useState<AccountType[]>([]);
  const [editExpiries, setEditExpiries] = useState<Record<string, string>>({});
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [accessNotice, setAccessNotice] = useState<NoticeState | null>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const currentUserId = profile?.userID !== undefined && profile?.userID !== null
    ? String(profile.userID)
    : '';
  const isSelfAccount = (userID: string | number) => currentUserId !== '' && String(userID) === currentUserId;

  const visibleIds = useMemo(
    () => users.map((user) => String(user.userID)),
    [users],
  );
  // Select-all never includes the signed-in administrator's own account:
  // it cannot be bulk-deleted (the backend also refuses it).
  const selectableIds = useMemo(
    () => visibleIds.filter((id) => id !== currentUserId),
    [visibleIds, currentUserId],
  );

  const userDepartments = useMemo(
    () => Array.from(new Set(
      users.map((user) => (user.department || '').trim()).filter(Boolean),
    )),
    [users],
  );
  const filterDepartmentOptions = useDepartmentOptions(department, userDepartments);
  const createDepartmentOptions = useDepartmentOptions(createForm.department);
  const editDepartmentOptions = useDepartmentOptions(selectedUser?.department);

  useEffect(() => {
    setSelectedIds((previous) => {
      const next = previous.filter((id) => visibleIds.includes(id));
      const unchanged = next.length === previous.length && next.every((id, index) => id === previous[index]);
      return unchanged ? previous : next;
    });
  }, [visibleIds]);

  useEffect(() => {
    if (!selectAllRef.current) return;
    const selectedVisible = selectableIds.filter((id) => selectedIds.includes(id)).length;
    selectAllRef.current.indeterminate = selectedVisible > 0 && selectedVisible < selectableIds.length;
  }, [selectedIds, selectableIds]);

  const roleCounts = useMemo(() => {
    const counts: Record<AccountType, number> = {
      student: 0, panel: 0, department_head: 0, dean: 0, admin: 0,
    };
    users.forEach((user) => {
      accountRoleList(user).forEach((item) => { counts[item] += 1; });
    });
    return counts;
  }, [users]);

  const openManage = (user: AccountUser) => {
    setSelectedUser({ ...user });
    setEditRoles(accountRoleList(user));
    const expiries: Record<string, string> = {};
    (user.role_details || []).forEach((item) => {
      if (item.is_active !== false && item.expires_at) {
        expiries[item.role] = toLocalDateTimeInput(item.expires_at);
      }
    });
    setEditExpiries(expiries);
    setAccessNotice(null);
    setConfirmDeactivate(false);
  };

  const toggleSelectedRole = (item: AccountType, checked: boolean) => {
    setEditRoles((previous) => {
      if (item === 'student' || item === 'admin') {
        return checked ? [item] : [];
      }
      const faculty: AccountType[] = previous.filter((r) => r === 'panel' || r === 'department_head' || r === 'dean');
      if (!checked) return faculty.filter((r) => r !== item);
      const next: AccountType[] = faculty.includes(item) ? faculty : [...faculty, item];
      return ROLE_PRIORITY.filter((r) => next.includes(r));
    });
  };

  const revokeSelectedRole = async (role: AccountType) => {
    if (!selectedUser || isSelfAccount(selectedUser.userID)) return;
    setAccessNotice(null);
    try {
      const result = await revokeUserRole({ userID: selectedUser.userID, role }).unwrap();
      const updated = {
        ...selectedUser,
        roles: result.roles,
        role_details: result.role_assignments,
        account_type: (result.roles[0] || selectedUser.account_type) as AccountType,
      };
      setSelectedUser(updated);
      setEditRoles(accountRoleList(updated));
      setEditExpiries((previous) => {
        const next = { ...previous };
        delete next[role];
        return next;
      });
      setAccessNotice({ tone: 'success', text: `${ACCOUNT_TYPE_LABELS[role]} role revoked.` });
      void refetchUsers();
    } catch (error) {
      setAccessNotice({ tone: 'error', text: errorMessage(error) });
    }
  };

  useEffect(() => {
    if (!selectedUser) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !savingAccess) setSelectedUser(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedUser, savingAccess]);

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds(checked ? selectableIds : []);
  };

  const toggleSelect = (userID: string, checked: boolean) => {
    setSelectedIds((previous) => (
      checked
        ? (previous.includes(userID) ? previous : [...previous, userID])
        : previous.filter((id) => id !== userID)
    ));
  };

  const resendActivation = async () => {
    if (!selectedUser) return;
    setAccessNotice(null);
    try {
      const result = await sendActivation(selectedUser.userID).unwrap();
      setAccessNotice({ tone: 'success', text: result.message });
    } catch (error) {
      setAccessNotice({ tone: 'error', text: errorMessage(error) });
    }
  };

  const confirmBulkDelete = async () => {
    setPageNotice(null);
    const accountsById = new Map(users.map((user) => [String(user.userID), user]));
    try {
      const result = await bulkDelete(selectedIds).unwrap();
      const skippedDetails = (result.skipped || []).map((entry) => {
        const account = accountsById.get(String(entry.userID));
        const label = account ? account.email : 'An account';
        return `${label}: ${entry.reason}`;
      });
      setPageNotice({
        tone: result.counts.skipped ? 'warning' : 'success',
        text: `${result.counts.deleted} account(s) deleted.`
          + (skippedDetails.length ? ` Skipped — ${skippedDetails.join('; ')}` : ''),
      });
      // Keep only the accounts the backend skipped still selected.
      const skippedIds = new Set((result.skipped || []).map((entry) => String(entry.userID)));
      setSelectedIds((previous) => previous.filter((id) => skippedIds.has(id)));
      setBulkConfirmOpen(false);
      setSelectedUser(null);
      void refetchUsers();
    } catch (error) {
      setPageNotice({ tone: 'error', text: errorMessage(error) });
      setBulkConfirmOpen(false);
    }
  };

  const toggleActive = async () => {
    if (!selectedUser || isSelfAccount(selectedUser.userID)) return;
    const nextActive = !selectedUser.is_active;
    setAccessNotice(null);
    try {
      await updateUser({
        userID: selectedUser.userID,
        userData: { is_active: nextActive } as never,
      }).unwrap();
      setSelectedUser((current) => (current ? { ...current, is_active: nextActive } : current));
      setConfirmDeactivate(false);
      setAccessNotice({
        tone: 'success',
        text: nextActive
          ? `Account activated for ${selectedUser.email}.`
          : `Account deactivated for ${selectedUser.email}. They can no longer sign in.`,
      });
      void refetchUsers();
    } catch (error) {
      setAccessNotice({ tone: 'error', text: errorMessage(error) });
    }
  };

  const exportCsv = () => {
    const headers = [
      'first_name', 'last_name', 'email', 'account_type',
      'department', 'is_active',
    ];
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.join(','),
      ...users.map((user) => [
        user.first_name,
        user.last_name,
        user.email,
        resolveRole(user),
        user.department || '',
        user.is_active ? 'true' : 'false',
      ].map(escape).join(',')),
    ];
    const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `rkive-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const saveAccess = async () => {
    if (!selectedUser) return;
    const isSelf = isSelfAccount(selectedUser.userID);
    const userData: Record<string, unknown> = {
      first_name: selectedUser.first_name,
      last_name: selectedUser.last_name,
      email: selectedUser.email,
      department: selectedUser.department || '',
    };

    // Superuser status is never granted from this screen. Administrators
    // also never change their own role/privileges (enforced server-side too).
    if (!isSelf) {
      if (!editRoles.length) {
        setAccessNotice({ tone: 'error', text: 'Select at least one account role.' });
        return;
      }
      if (isExclusiveAccountRole(editRoles)) {
        userData.account_type = editRoles[0];
      } else {
        const facultyRoles = ROLE_PRIORITY.filter((r) => editRoles.includes(r));
        if (!facultyRoles.length) {
          setAccessNotice({ tone: 'error', text: 'Student and Admin accounts cannot hold faculty roles.' });
          return;
        }
        userData.roles = facultyRoles.map((role) => ({
          role,
          expires_at: toIsoOrNull(editExpiries[role]),
        }));
      }
    }

    setAccessNotice(null);
    try {
      await updateUser({
        userID: selectedUser.userID,
        userData: userData as never,
      }).unwrap();
      setAccessNotice({ tone: 'success', text: `Account updated for ${selectedUser.email}.` });
      setSelectedUser(null);
      void refetchUsers();
    } catch (error) {
      setAccessNotice({ tone: 'error', text: errorMessage(error) });
    }
  };

  const submitCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateNotice(null);

    const password = createForm.password.trim();
    const repassword = createForm.repassword.trim();
    if (password || repassword) {
      if (password !== repassword) {
        setCreateNotice({ tone: 'error', text: 'Passwords do not match.' });
        return;
      }
    } else if (!createForm.activation_required) {
      setCreateNotice({ tone: 'error', text: 'Enter a password or turn on “Send activation email”.' });
      return;
    }

    if (!createForm.roles.length) {
      setCreateNotice({ tone: 'error', text: 'Select at least one account role.' });
      return;
    }
    const facultyRoles = ROLE_PRIORITY.filter((r) => createForm.roles.includes(r));
    const exclusive = isExclusiveAccountRole(createForm.roles);
    if (!exclusive && (!facultyRoles.length || createForm.roles.some((r) => r === 'student' || r === 'admin'))) {
      setCreateNotice({ tone: 'error', text: 'Student and Admin accounts cannot be combined with faculty roles.' });
      return;
    }
    const body: AddUserInput = {
      first_name: createForm.first_name.trim(),
      last_name: createForm.last_name.trim(),
      email: createForm.email.trim(),
      department: createForm.department,
      activation_required: createForm.activation_required,
    };
    if (exclusive) {
      body.account_type = createForm.roles[0];
    } else {
      body.roles = facultyRoles.map((role) => ({
        role,
        expires_at: toIsoOrNull(createForm.expiries[role]),
      }));
    }
    if (password) {
      body.password = password;
      body.repassword = repassword;
    }

    try {
      const result = await addUser(body).unwrap();
      const createdLabel = exclusive
        ? ACCOUNT_TYPE_LABELS[createForm.roles[0]]
        : facultyRoles.map((r) => ACCOUNT_TYPE_LABELS[r]).join(' + ');
      setCreateNotice({
        tone: 'success',
        text: `${createdLabel} account created for ${result.email}.`,
      });
      setCreateForm({
        first_name: '',
        last_name: '',
        email: '',
        roles: ['student'],
        expiries: {},
        department: profile?.department || '',
        password: '',
        repassword: '',
        activation_required: true,
      });
      void refetchUsers();
    } catch (error) {
      setCreateNotice({ tone: 'error', text: errorMessage(error) });
    }
  };

  const downloadTemplate = async () => {
    try {
      const result = await getTemplate();
      if (!result.data) throw new Error('Template could not be downloaded.');
      const url = URL.createObjectURL(result.data as Blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'rkive-account-template.csv';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setImportNotice({ tone: 'error', text: errorMessage(error) });
    }
  };

  const buildImportForm = (action: 'preview' | 'commit') => {
    const body = new FormData();
    body.append('action', action);
    if (importFile) body.append('file', importFile);
    return body;
  };

  const submitPreview = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setImportNotice(null);
    if (!importFile) {
      setImportNotice({ tone: 'error', text: 'Choose a CSV file first.' });
      return;
    }
    try {
      const result = await previewImport(buildImportForm('preview')).unwrap();
      setImportResult(result);
      if (!result.rows.length) {
        setImportNotice({ tone: 'error', text: 'The CSV contained no account rows.' });
      }
    } catch (error) {
      setImportResult(null);
      setImportNotice({ tone: 'error', text: errorMessage(error) });
    }
  };

  const submitCommit = async (rows?: AccountImportResult['rows']) => {
    setImportNotice(null);
    try {
      const result = rows
        ? await commitImport({ action: 'commit', rows }).unwrap()
        : await commitImport(buildImportForm('commit')).unwrap();
      setImportResult(result);
      setImportNotice({
        tone: result.summary.failed ? 'warning' : 'success',
        text: `${result.summary.created ?? 0} account(s) created; ${result.summary.failed ?? 0} failed.`,
      });
      void refetchUsers();
    } catch (error) {
      setImportNotice({ tone: 'error', text: errorMessage(error) });
    }
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearch('');
    setRole('');
    setDepartment('');
    setStatus('');
    setSelectedIds([]);
  };

  const hasActiveFilters = Boolean(searchInput || search || role || department || status);

  const validPreview = importResult?.rows.filter((row) => row.status === 'valid') || [];
  const failedRows = importResult?.rows.filter((row) => row.status !== 'success') || [];

  return (
    <div className="flex min-h-screen bg-brandSurface text-ink">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 px-5 pb-12 pt-24 sm:px-8 md:pt-10 lg:px-10">
          <div className="mx-auto w-full max-w-7xl">
            <header className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
              <div>
                <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-brandGold">
                  RKIVE / System Owner
                </p>
                <h1 className="text-3xl font-bold tracking-tight text-brandNavy sm:text-4xl">
                  Accounts &amp; Privileged Access
                </h1>
                <p className="mt-3 max-w-3xl text-sm text-mutedSlate">
                  Directory, privileged roles, activation and CSV imports in one place. The former Superadmin role was consolidated into Admin and is not assignable.
                </p>
              </div>
              <button type="button" className="rk-button-secondary shrink-0" onClick={exportCsv} disabled={usersLoading || !users.length}>
                <FiDownload size={16} aria-hidden="true" />
                Export CSV
              </button>
            </header>

            <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {ALL_ROLES.map((item) => (
                <div key={item} className="rk-card px-4 py-3">
                  <p className="text-2xl font-bold text-brandNavy">{roleCounts[item]}</p>
                  <p className="mt-1 text-[11px] font-semibold text-mutedSlate">{ACCOUNT_TYPE_LABELS[item]}</p>
                </div>
              ))}
            </div>

            {pageNotice ? (
              <div className="mb-8">
                <Notice
                  tone={pageNotice.tone}
                  title={pageNotice.tone === 'success' ? 'Done' : pageNotice.tone === 'warning' ? 'Partial deletion' : 'Account action failed'}
                  message={pageNotice.text}
                />
              </div>
            ) : null}

            {accessNotice ? (
              <div className="mb-8">
                <Notice
                  tone={accessNotice.tone === 'success' ? 'success' : 'error'}
                  title={accessNotice.tone === 'success' ? 'Access updated' : 'Access not updated'}
                  message={accessNotice.text}
                />
              </div>
            ) : null}

            <section className="rk-card mb-8 p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="rk-section-title">Account directory</h2>
                  <p className="mt-1 text-xs text-mutedSlate">
                    Search accounts, review roles, and manage privileged access from the same table.
                    Status shows sign-in activation; Review shows role/registration review state.
                  </p>
                </div>
                {usersFetching && !usersLoading ? <ActionSpinner label="Refreshing accounts" /> : null}
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                <label className="block lg:col-span-2">
                  <span className="mb-2 block text-xs font-bold text-mutedSlate">Search</span>
                  <div className="relative">
                    <FiSearch size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-mutedSlate" aria-hidden="true" />
                    <input
                      className="rk-input pl-10"
                      value={searchInput}
                      onChange={(event) => setSearchInput(event.target.value)}
                      placeholder="Name or email"
                      aria-label="Search accounts by name or email"
                    />
                  </div>
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-mutedSlate">Role</span>
                  <select className="rk-input" value={role} onChange={(event) => setRole(event.target.value as AccountType | '')}>
                    <option value="">All Roles</option>
                    {ALL_ROLES.map((item) => (
                      <option key={item} value={item}>{ACCOUNT_TYPE_LABELS[item]}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-mutedSlate">Department</span>
                  <select
                    className="rk-input"
                    value={department}
                    onChange={(event) => setDepartment(event.target.value)}
                  >
                    <option value="">All Departments</option>
                    {filterDepartmentOptions.map((item) => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-mutedSlate">Status</span>
                  <select
                    className="rk-input"
                    value={status}
                    onChange={(event) => setStatus(event.target.value as 'active' | 'inactive' | '')}
                  >
                    <option value="">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </label>
              </div>

              {selectedIds.length ? (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                  <p className="text-xs font-bold text-rose-800">
                    {selectedIds.length} account(s) selected
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="rk-button-secondary" onClick={() => setSelectedIds([])}>
                      Clear selection
                    </button>
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
                      onClick={() => setBulkConfirmOpen(true)}
                    >
                      <FiTrash2 size={15} aria-hidden="true" />
                      Delete selected
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-mutedSlate">
                  {usersLoading ? 'Loading accounts...' : `${users.length} account(s) found`}
                </p>
                <button type="button" className="rk-button-secondary" onClick={resetFilters}>
                  <FiRefreshCw size={15} aria-hidden="true" />
                  Reset filters
                </button>
              </div>

              {usersError ? (
                <div className="mt-6">
                  <Notice
                    tone="error"
                    title="The account directory could not be loaded."
                    message="Check your connection and retry. No account data was changed."
                    onRetry={() => void refetchUsers()}
                  />
                </div>
              ) : usersLoading ? (
                <div className="mt-6 space-y-3" role="status" aria-busy="true" aria-label="Loading accounts">
                  <p className="sr-only">Loading accounts…</p>
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div key={index} className="rk-skeleton h-14 w-full" />
                  ))}
                </div>
              ) : users.length === 0 ? (
                <div className="mt-6">
                  <EmptyState
                    title={hasActiveFilters ? 'No accounts match these filters.' : 'No accounts yet.'}
                    description={hasActiveFilters
                      ? 'No accounts match the current search and filters. Reset the filters to see every account.'
                      : 'Create the first account below, or import accounts from a CSV file.'}
                    action={hasActiveFilters
                      ? <button type="button" className="rk-button-secondary" onClick={resetFilters}>Reset filters</button>
                      : undefined}
                  />
                </div>
              ) : (
                <>
                {/* Mobile account cards (table below is hidden on small screens) */}
                <div className="mt-6 space-y-3 md:hidden">
                  {users.map((user) => (
                    <div key={user.userID} className="rk-card p-4">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4 shrink-0 accent-brandNavy"
                          checked={selectedIds.includes(String(user.userID))}
                          onChange={(event) => toggleSelect(String(user.userID), event.target.checked)}
                          disabled={isSelfAccount(user.userID)}
                          aria-label={`Select ${accountDisplayName(user)}`}
                          title={isSelfAccount(user.userID) ? 'You cannot delete your own account' : undefined}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink">{accountDisplayName(user)}</p>
                          <p className="break-all text-xs text-mutedSlate">{user.email}</p>
                        </div>
                        <button
                          type="button"
                          className="rk-button-secondary shrink-0"
                          onClick={() => openManage(user)}
                          aria-label={`Manage ${accountDisplayName(user)}`}
                        >
                          Manage
                        </button>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <RoleBadge user={user} />
                        <StatusBadge status={user.is_active ? 'active' : 'inactive'} label={user.is_active ? 'Active' : 'Inactive'} />
                        <ReviewBadge user={user} />
                      </div>
                      <p className="mt-2 text-xs text-mutedSlate">
                        <span className="font-semibold text-ink">Department:</span> {user.department || '—'}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="mt-6 hidden overflow-x-auto md:block">
                  <table className="rk-table min-w-[900px]">
                    <thead>
                      <tr>
                        <th className="w-10">
                          <input
                            ref={selectAllRef}
                            type="checkbox"
                            className="h-4 w-4 accent-brandNavy"
                            checked={selectableIds.length > 0 && selectableIds.every((id) => selectedIds.includes(id))}
                            onChange={(event) => toggleSelectAll(event.target.checked)}
                            disabled={!selectableIds.length}
                            aria-label="Select all accounts on this page"
                            title="Selects the accounts shown here, except your own account"
                          />
                        </th>
                        <th>Account</th>
                        <th>Role</th>
                        <th>Department</th>
                        <th>Status</th>
                        <th>Review</th>
                        <th className="text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((user) => (
                        <tr key={user.userID}>
                          <td>
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-brandNavy"
                              checked={selectedIds.includes(String(user.userID))}
                              onChange={(event) => toggleSelect(String(user.userID), event.target.checked)}
                              disabled={isSelfAccount(user.userID)}
                              aria-label={`Select ${accountDisplayName(user)}`}
                              title={isSelfAccount(user.userID) ? 'You cannot delete your own account' : undefined}
                            />
                          </td>
                          <td>
                            <p className="font-semibold text-ink">{accountDisplayName(user)}</p>
                            <p className="max-w-[240px] break-all text-xs text-mutedSlate" title={user.email}>{user.email}</p>
                          </td>
                          <td><RoleBadge user={user} /></td>
                          <td className="text-sm">{user.department || '—'}</td>
                          <td><StatusBadge status={user.is_active ? 'active' : 'inactive'} label={user.is_active ? 'Active' : 'Inactive'} /></td>
                          <td><ReviewBadge user={user} /></td>
                          <td className="text-right">
                            <button
                              type="button"
                              className="rk-button-secondary"
                              onClick={() => openManage(user)}
                              aria-label={`Manage ${accountDisplayName(user)}`}
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </section>

            <div className="grid gap-8 xl:grid-cols-2">
              <section className="rk-card p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="rk-section-title">Create one account</h2>
                    <p className="mt-1 text-xs text-mutedSlate">
                      Assign Student, Panel / Adviser, Department Head, Dean or Admin. Panel / Adviser accounts are added to the nomination roster automatically.
                    </p>
                  </div>
                  <FiPlus className="shrink-0 text-brandGold" size={24} aria-hidden="true" />
                </div>

                {createNotice ? (
                  <div className="mt-5">
                    <Notice
                      tone={createNotice.tone}
                      title={createNotice.tone === 'success' ? 'Account created' : 'Account not created'}
                      message={createNotice.text}
                    />
                  </div>
                ) : null}

                <form className="mt-6 space-y-5" onSubmit={submitCreate}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-mutedSlate">First name</span>
                      <input required className="rk-input" value={createForm.first_name} onChange={(e) => setCreateForm({ ...createForm, first_name: e.target.value })} />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-mutedSlate">Last name</span>
                      <input required className="rk-input" value={createForm.last_name} onChange={(e) => setCreateForm({ ...createForm, last_name: e.target.value })} />
                    </label>
                  </div>
                  <label className="block">
                    <span className="mb-2 block text-xs font-bold text-mutedSlate">Email</span>
                    <input required type="email" className="rk-input" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} />
                  </label>
                  <fieldset>
                    <legend className="mb-2 text-xs font-bold text-mutedSlate">Account roles</legend>
                    <p className="mb-3 text-[11px] leading-4 text-mutedSlate">
                      Faculty roles can be combined. Student and Admin are separate account types and cannot be combined with faculty roles.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {CREATABLE_ROLES.map((item) => {
                        const checked = createForm.roles.includes(item);
                        const isFacultyOption = FACULTY_ROLE_OPTIONS.includes(item);
                        return (
                          <div
                            key={item}
                            className={`rounded-xl border px-4 py-3 transition ${
                              checked
                                ? 'border-brandNavy bg-brandNavy-50'
                                : 'border-slate-200 bg-white hover:border-brandNavy/40'
                            }`}
                          >
                            <label className="flex cursor-pointer items-start gap-3">
                              <input
                                type="checkbox"
                                className="mt-1 h-4 w-4 accent-brandNavy"
                                checked={checked}
                                onChange={(event) => {
                                  const nextChecked = event.target.checked;
                                  setCreateForm((previous) => {
                                    const current = previous.roles;
                                    let nextRoles: AccountType[];
                                    if (item === 'student' || item === 'admin') {
                                      nextRoles = nextChecked ? [item] : [];
                                    } else if (nextChecked) {
                                      const faculty = current.filter((r) => r === 'panel' || r === 'department_head' || r === 'dean');
                                      nextRoles = faculty.includes(item) ? faculty : [...faculty, item];
                                    } else {
                                      nextRoles = current.filter((r) => r !== item);
                                    }
                                    return {
                                      ...previous,
                                      roles: nextRoles,
                                      expiries: isFacultyOption || item === 'student' || item === 'admin' ? previous.expiries : previous.expiries,
                                    };
                                  });
                                }}
                              />
                              <span>
                                <span className="block text-sm font-bold text-brandNavy">{ACCOUNT_TYPE_LABELS[item]}</span>
                                <span className="mt-1 block text-[11px] leading-4 text-mutedSlate">{ROLE_DESCRIPTIONS[item]}</span>
                              </span>
                            </label>
                            {isFacultyOption && checked ? (
                              <label className="mt-3 block border-t border-brandBorder/70 pt-3">
                                <span className="mb-1.5 block text-[11px] font-semibold text-mutedSlate">Expires at (optional)</span>
                                <input
                                  type="datetime-local"
                                  className="rk-input"
                                  value={createForm.expiries[item] || ''}
                                  onChange={(event) => setCreateForm((previous) => ({
                                    ...previous,
                                    expiries: { ...previous.expiries, [item]: event.target.value },
                                  }))}
                                />
                              </label>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </fieldset>
                  <label className="block">
                    <span className="mb-2 block text-xs font-bold text-mutedSlate">Department</span>
                    <select
                      required
                      className="rk-input"
                      value={createForm.department}
                      onChange={(e) => setCreateForm({ ...createForm, department: e.target.value })}
                    >
                      <option value="">Select department</option>
                      {createDepartmentOptions.map((item) => (
                        <option key={item.value} value={item.value}>{item.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-brandSurface p-4">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 accent-brandNavy"
                      checked={createForm.activation_required}
                      onChange={(e) => setCreateForm({ ...createForm, activation_required: e.target.checked })}
                    />
                    <span>
                      <span className="block text-sm font-semibold">Send activation email</span>
                      <span className="block text-xs text-mutedSlate">Recommended. The account stays inactive until the user activates it.</span>
                    </span>
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-mutedSlate">Password</span>
                      <input
                        type="password"
                        name="password"
                        autoComplete="new-password"
                        required={!createForm.activation_required}
                        className="rk-input"
                        placeholder="Password"
                        value={createForm.password}
                        onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-mutedSlate">Confirm password</span>
                      <input
                        type="password"
                        name="repassword"
                        autoComplete="new-password"
                        required={!createForm.activation_required}
                        className="rk-input"
                        placeholder="Confirm password"
                        value={createForm.repassword}
                        onChange={(e) => setCreateForm({ ...createForm, repassword: e.target.value })}
                      />
                    </label>
                  </div>
                  <p className="-mt-3 text-xs text-mutedSlate">
                    {createForm.activation_required
                      ? 'Optional — set a password now, or leave blank and let the activation link set it.'
                      : 'Required — set the password for this account.'}
                  </p>
                  <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
                    {creating ? <ActionSpinner label="Creating account" /> : null}
                    <button type="submit" disabled={creating} className="rk-button-primary">
                      Create account
                    </button>
                  </div>
                </form>
              </section>

              <section className="rk-card p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="rk-section-title">Bulk account import</h2>
                    <p className="mt-1 text-xs text-mutedSlate">
                      Preview every row before committing. Failed rows can be retried without duplicating successful accounts.
                    </p>
                  </div>
                  <FiFileText className="shrink-0 text-brandGold" size={24} aria-hidden="true" />
                </div>

                {importNotice ? (
                  <div className="mt-5">
                    <Notice
                      tone={importNotice.tone}
                      title={importNotice.tone === 'success' ? 'Import complete' : 'Import needs attention'}
                      message={importNotice.text}
                    />
                  </div>
                ) : null}

                <div className="mt-6 flex flex-wrap gap-3">
                  <button type="button" className="rk-button-secondary" onClick={() => void downloadTemplate()} disabled={downloadingTemplate}>
                    {downloadingTemplate ? <ActionSpinner label="Preparing template" /> : <FiDownload size={16} aria-hidden="true" />}
                    Download CSV template
                  </button>
                </div>

                <form className="mt-6 space-y-4" onSubmit={submitPreview}>
                  <label className="block">
                    <span className="mb-2 block text-xs font-bold text-mutedSlate">CSV file</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="rk-input"
                      onChange={(event) => {
                        setImportFile(event.target.files?.[0] || null);
                        setImportResult(null);
                      }}
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="submit" className="rk-button-primary" disabled={previewing || !importFile}>
                      {previewing ? <ActionSpinner label="Validating rows" /> : <FiUploadCloud size={16} aria-hidden="true" />}
                      Preview import
                    </button>
                    {importResult ? (
                      <button type="button" className="rk-button-secondary" onClick={() => void submitCommit()} disabled={importing || !validPreview.length}>
                        {importing ? <ActionSpinner label="Importing" /> : <FiCheckCircle size={16} aria-hidden="true" />}
                        Commit {validPreview.length} valid row(s)
                      </button>
                    ) : null}
                  </div>
                </form>

                {importResult ? (
                  <div className="mt-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brandSurface p-4">
                      <p className="text-xs font-semibold text-brandNavy">
                        {importResult.summary.total} row(s): {importResult.summary.valid ?? 0} valid, {importResult.summary.invalid ?? 0} invalid
                      </p>
                      {failedRows.length ? (
                        <button type="button" className="rk-button-secondary" onClick={() => void submitCommit(failedRows)} disabled={importing}>
                          <FiRefreshCw size={15} aria-hidden="true" />
                          Retry {failedRows.length} failed row(s)
                        </button>
                      ) : null}
                    </div>
                    {importResult.rows.length ? (
                      <div className="mt-4 overflow-x-auto">
                        <table className="rk-table min-w-[640px]">
                          <thead>
                            <tr>
                              <th>Row</th>
                              <th>Account</th>
                              <th>Role</th>
                              <th>Result</th>
                            </tr>
                          </thead>
                          <tbody>
                            {importResult.rows.map((row, index) => (
                              <tr key={`${row.email || 'row'}-${index}`}>
                                <td className="rk-id">{row._row ?? index + 2}</td>
                                <td>
                                  <p className="font-semibold">{row.first_name} {row.last_name}</p>
                                  <p className="text-xs text-mutedSlate">{row.email}</p>
                                </td>
                                <td>{row.role_label || row.account_type || '—'}</td>
                                <td>
                                  <StatusBadge status={row.status} />
                                  {row.errors.length ? (
                                    <ul className="mt-2 space-y-1 text-[11px] text-rose-700">
                                      {row.errors.map((message) => <li key={message}>{message}</li>)}
                                    </ul>
                                  ) : null}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </section>
            </div>

            <div className="mt-8 flex items-center gap-2 text-xs text-mutedSlate">
              <FiShield size={14} aria-hidden="true" />
              Every create, import and role decision is written to the audit log.
            </div>
          </div>
        </main>
        <Footer />
      </div>

      {selectedUser ? (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget && !savingAccess) setSelectedUser(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="manage-account-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <FiShield className="text-brandNavy" aria-hidden="true" />
                <h3 id="manage-account-title" className="text-lg font-bold text-brandNavy">Manage account</h3>
              </div>
              <button
                type="button"
                className="rk-button-secondary !px-2.5"
                onClick={() => setSelectedUser(null)}
                disabled={savingAccess}
                aria-label="Close account management"
              >
                <FiX size={16} aria-hidden="true" />
              </button>
            </div>

            <section aria-label="Account information" className="rounded-xl border border-brandBorder bg-brandSurface/60 p-4">
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-mutedSlate">Account information</h4>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold text-mutedSlate">Name</dt>
                  <dd className="mt-0.5 font-semibold text-ink">{accountDisplayName(selectedUser)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-mutedSlate">Email</dt>
                  <dd className="mt-0.5 break-all text-ink">{selectedUser.email}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-mutedSlate">Roles</dt>
                  <dd className="mt-1"><RoleBadge user={selectedUser} /></dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-mutedSlate">Department</dt>
                  <dd className="mt-0.5 text-ink">{selectedUser.department || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-mutedSlate">Activation status</dt>
                  <dd className="mt-1">
                    <StatusBadge status={selectedUser.is_active ? 'active' : 'inactive'} label={selectedUser.is_active ? 'Active' : 'Inactive'} />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-mutedSlate">Review</dt>
                  <dd className="mt-1"><ReviewBadge user={selectedUser} /></dd>
                </div>
              </dl>
              {accountRoleList(selectedUser).includes('student') ? (
                <p className="mt-3 text-xs leading-5 text-mutedSlate">
                  Academic registration approval is managed in the registration review workflows; this directory only shows its status.
                </p>
              ) : null}
            </section>

            <section aria-label="Account actions" className="mt-6">
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-mutedSlate">Account actions</h4>
              {isSelfAccount(selectedUser.userID) ? (
                <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-800">
                  This is your own account. You cannot change your own role or deactivate your own account; another administrator must do that.
                </p>
              ) : null}
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-mutedSlate">Department</span>
                <select
                  className="rk-input"
                  value={selectedUser.department || ''}
                  disabled={isSelfAccount(selectedUser.userID)}
                  onChange={(event) => setSelectedUser({ ...selectedUser, department: event.target.value })}
                >
                  <option value="">Select department</option>
                  {editDepartmentOptions.map((item) => (
                    <option key={item.value} value={item.value}>{item.label}</option>
                  ))}
                </select>
              </label>
              <fieldset className="mt-5">
                <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-mutedSlate">Roles</legend>
                <div className="space-y-2">
                  {CREATABLE_ROLES.map((item) => {
                    const checked = editRoles.includes(item);
                    const isFacultyOption = FACULTY_ROLE_OPTIONS.includes(item);
                    return (
                      <div
                        key={item}
                        className={`rounded-xl border px-4 py-3 ${
                          isSelfAccount(selectedUser.userID) ? 'opacity-60' : ''
                        } ${checked ? 'border-brandNavy bg-brandNavy-50' : 'border-slate-200'}`}
                      >
                        <label className={`flex items-center gap-3 ${isSelfAccount(selectedUser.userID) ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
                          <input
                            type="checkbox"
                            disabled={isSelfAccount(selectedUser.userID)}
                            checked={checked}
                            onChange={(event) => toggleSelectedRole(item, event.target.checked)}
                          />
                          <span className="text-sm font-semibold">{ACCOUNT_TYPE_LABELS[item]}</span>
                        </label>
                        {isFacultyOption && checked ? (
                          <label className="mt-2 block pl-7">
                            <span className="mb-1 block text-[11px] font-semibold text-mutedSlate">Expires at (optional)</span>
                            <input
                              type="datetime-local"
                              className="rk-input"
                              disabled={isSelfAccount(selectedUser.userID)}
                              value={editExpiries[item] || ''}
                              onChange={(event) => setEditExpiries((previous) => ({ ...previous, [item]: event.target.value }))}
                            />
                          </label>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] leading-4 text-mutedSlate">
                  Unchecking a faculty role and saving revokes it immediately. Student and Admin are separate account types.
                </p>
                {(selectedUser.role_details || []).some((item) => item.is_active !== false) ? (
                  <div className="mt-3 rounded-xl border border-brandBorder bg-brandSurface/60 p-3">
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-mutedSlate">Role assignments</p>
                    <ul className="space-y-2">
                      {(selectedUser.role_details || []).filter((item) => item.is_active !== false).map((item) => (
                        <li key={`${item.role}-${item.id ?? 'legacy'}`} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span>
                            <span className="font-semibold text-ink">{ACCOUNT_TYPE_LABELS[item.role]}</span>
                            {item.expires_at ? (
                              <span className="ml-2 text-mutedSlate">Expires {new Date(item.expires_at).toLocaleString()}</span>
                            ) : (
                              <span className="ml-2 text-mutedSlate">No expiry</span>
                            )}
                          </span>
                          {!isSelfAccount(selectedUser.userID) ? (
                            <button
                              type="button"
                              className="rk-btn-danger-outline !px-2.5 !py-1 text-[11px]"
                              onClick={() => void revokeSelectedRole(item.role)}
                            >
                              Revoke
                            </button>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </fieldset>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                {selectedUser.is_active ? (
                  confirmDeactivate ? (
                    <span className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                      Deactivate this account? They will no longer be able to sign in.
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60"
                        onClick={() => void toggleActive()}
                        disabled={savingAccess || isSelfAccount(selectedUser.userID)}
                      >
                        Confirm deactivation
                      </button>
                      <button type="button" className="rk-button-secondary !px-3 !py-1.5" onClick={() => setConfirmDeactivate(false)}>
                        Keep active
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="rk-btn-danger-outline"
                      onClick={() => setConfirmDeactivate(true)}
                      disabled={isSelfAccount(selectedUser.userID)}
                      title={isSelfAccount(selectedUser.userID) ? 'You cannot deactivate your own account' : undefined}
                    >
                      Deactivate account
                    </button>
                  )
                ) : (
                  <>
                    <button
                      type="button"
                      className="rk-btn-success"
                      onClick={() => void toggleActive()}
                      disabled={savingAccess || isSelfAccount(selectedUser.userID)}
                    >
                      Activate account
                    </button>
                    <button
                      type="button"
                      className="rk-button-secondary"
                      onClick={() => void resendActivation()}
                      disabled={sendingActivation}
                    >
                      {sendingActivation ? <ActionSpinner label="Sending" /> : <FiMail size={15} aria-hidden="true" />}
                      Resend activation link
                    </button>
                  </>
                )}
              </div>
            </section>

            {accessNotice ? (
              <div className="mt-4">
                <Notice
                  tone={accessNotice.tone}
                  title={accessNotice.tone === 'success' ? 'Done' : 'Account not updated'}
                  message={accessNotice.text}
                />
              </div>
            ) : null}
            <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-5">
              <button type="button" className="rk-button-secondary" onClick={() => setSelectedUser(null)} disabled={savingAccess}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void saveAccess()}
                disabled={savingAccess}
                className="inline-flex items-center gap-2 rounded-xl bg-brandNavy px-5 py-2 text-sm font-bold text-white disabled:opacity-60"
              >
                <FiSave size={16} aria-hidden="true" />
                {savingAccess ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {bulkConfirmOpen ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 p-4">
          <div role="alertdialog" aria-modal="true" className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-2 text-rose-700">
              <FiTrash2 size={20} aria-hidden="true" />
              <h3 className="text-lg font-bold">Delete {selectedIds.length} account(s)?</h3>
            </div>
            <p className="mt-4 text-sm text-slate-600">
              All selected accounts will lose system access immediately. Your own account cannot be selected and is also skipped by the server. This cannot be undone.
            </p>
            <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto rounded-xl border border-slate-200 px-4 py-3 text-xs text-slate-700" aria-label="Accounts to be deleted">
              {users.filter((user) => selectedIds.includes(String(user.userID))).map((user) => (
                <li key={user.userID} className="break-all">
                  <span className="font-semibold text-ink">{accountDisplayName(user)}</span>
                  <span className="text-mutedSlate"> — {user.email}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-800">
              Historical nominations and audit records are preserved. Linked Panel / Adviser roster names remain available for past assignments.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" className="rk-button-secondary" onClick={() => setBulkConfirmOpen(false)} disabled={bulkDeleting}>
                Cancel
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-sm font-bold text-white disabled:opacity-60"
                onClick={() => void confirmBulkDelete()}
                disabled={bulkDeleting}
              >
                {bulkDeleting ? <ActionSpinner label="Deleting" /> : <FiTrash2 size={15} aria-hidden="true" />}
                {bulkDeleting ? 'Deleting...' : `Delete ${selectedIds.length} account(s)`}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
