import { useState, ChangeEvent, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAppDispatch } from '@/redux/hooks';
import {
  useLoginMutation,
  useGetUserRoleMutation,
  normalizeAccountType,
} from '@/redux/features/authApiSlice';
import { setAuthLogin } from '@/redux/features/authSlice';
import { apiSlice } from '@/redux/services/apiSlice';
import { toast } from 'react-toastify';

export default function useLogin() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [login, { isLoading }] = useLoginMutation();
  const [getUserRole] = useGetUserRoleMutation();

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const { email, password } = formData;
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setFormData({ ...formData, [name]: value });
    setSubmitError(null);
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrors({});
    setSubmitError(null);

    try {
      await login({ email, password }).unwrap();
      const roleResponse = await getUserRole({}).unwrap();

      const accountType = normalizeAccountType(
        roleResponse.role || roleResponse.account_type
      );
      // Exactly five roles. Canonical accountType wins; legacy flags are
      // fallbacks only, and a canonical Admin is never treated as Dean or
      // Department Head from stale flags.
      const isDepartmentHead = accountType === 'department_head'
        || (accountType !== 'admin' && Boolean(roleResponse.is_department_head));
      const isAdmin = accountType === 'admin'
        || Boolean(roleResponse.is_admin ?? roleResponse.is_research_admin)
        || Boolean(roleResponse.is_superuser);
      const isPanel = accountType === 'panel'
        || Boolean(roleResponse.is_panel ?? roleResponse.is_faculty);
      const isDean = accountType === 'dean'
        || (accountType !== 'admin' && Boolean(roleResponse.is_dean));

      // Identity just changed: drop any cached queries from a previous
      // account in this SPA session (e.g. switching accounts without
      // logging out first) so the new workspace refetches its own data.
      // The role result above came from a mutation and is unaffected.
      dispatch(apiSlice.util.resetApiState());

      dispatch(setAuthLogin({
        isActive: roleResponse.is_active,
        isStaff: isAdmin,
        isSuperuser: isAdmin,
        isDean,
        isHeadDept: isDepartmentHead,
        isDepartmentHead,
        isFaculty: isPanel,
        isPanel,
        isStudent: accountType === 'student',
        accountType,
        department: roleResponse.department || '',
        programScope: roleResponse.program_scope || [],
        canCreateAccounts: Boolean(roleResponse.can_create_accounts),
        canManageAccounts: Boolean(roleResponse.can_manage_accounts),
        canImportAccounts: Boolean(roleResponse.can_import_accounts),
        canAssignPanels: Boolean(roleResponse.can_assign_panels),
        canManageSettings: Boolean(roleResponse.can_manage_settings),
      }));

      toast.success('Logged in');

      if (!roleResponse.is_active) {
        toast.error('Your account is not active.');
        return;
      }

      if (accountType === 'admin' || isAdmin) {
        router.push('/admin');
      } else if (isDean) {
        router.push('/dean');
      } else if (isDepartmentHead) {
        router.push('/department-head');
      } else if (isPanel) {
        router.push('/panel');
      } else {
        router.push('/user');
      }
    } catch (error: any) {
      const messages: string[] = [];
      if (error.data) {
        Object.keys(error.data).forEach((field) => {
          const value = error.data[field];
          if (Array.isArray(value)) {
            value.forEach((message) => messages.push(`${message}`));
          } else {
            messages.push(`${value}`);
          }
        });
      }
      const message = messages.length
        ? messages.join(' ')
        : 'Failed to log in. Please try again later.';
      setSubmitError(message);
      toast.error(message);
    }
  };

  return {
    email,
    password,
    isLoading,
    errors,
    submitError,
    onChange,
    onSubmit,
  };
}
