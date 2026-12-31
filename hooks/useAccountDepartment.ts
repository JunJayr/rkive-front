import { useGetProfileQuery } from '@/redux/features/authApiSlice';
import { useAppSelector } from '@/redux/hooks';

export function useAccountDepartment(registrationDepartment?: string | null) {
  const { data: profile } = useGetProfileQuery();
  const { department, roles, accountType } = useAppSelector(state => state.auth);
  if (accountType === 'admin' || roles.includes('admin')) return undefined;
  return (profile?.department ?? department)?.trim() || registrationDepartment?.trim() || undefined;
}
