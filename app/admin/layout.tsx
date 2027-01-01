import { RequireAuth } from '@/components/utils';
import '@fontsource-variable/source-sans-3';
import './admin.css';

interface Props {
	children: React.ReactNode;
}

export default function Layout({ children }: Props) {
	// Admin workspace: system administration only (no academic approvals).
	return <RequireAuth allow={['admin']}><div className="rk-admin">{children}</div></RequireAuth>;
}
