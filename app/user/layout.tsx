import { RequireAuth } from '@/components/utils';

interface Props {
	children: React.ReactNode;
}

export default function Layout({ children }: Props) {
	// Student workspace (Panel accounts may use repository search pages).
	return <RequireAuth allow={['student', 'panel']}>{children}</RequireAuth>;
}