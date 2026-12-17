import { redirect } from 'next/navigation';

/**
 * Panel registration moved out of the authenticated workspace: applicants
 * register publicly and accounts are created on Department Head approval.
 * Approved panel members manage their profile and signature in settings.
 */
export default function LegacyPanelRegistrationPage() {
  redirect('/panel/settings');
}
