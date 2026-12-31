import { RequireAuth } from '@/components/utils';

interface Props {
	children: React.ReactNode;
}

export default function Layout({ children }: Props) {
	// Admin workspace: system administration only (no academic approvals).
	return <RequireAuth allow={['admin']}>{children}</RequireAuth>;
}
