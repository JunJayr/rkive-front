'use client';

/**
 * Panel account settings. Panel registration itself happened before account
 * creation (public registration + Department Head approval), so this page
 * is profile maintenance only — personal information, department, the
 * centralized e-signature used by approval workflows, and password change.
 * It reuses the shared profile workspace, which selects the panel sidebar
 * for panel accounts.
 */
import ProfilePage from '../../profile/page';

export default function PanelSettingsPage() {
  return <ProfilePage />;
}
