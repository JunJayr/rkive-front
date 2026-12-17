import { redirect } from 'next/navigation';

/** Legacy schedule route — the dedicated page is now /panel/schedules. */
export default function LegacyPanelSchedulePage() {
  redirect('/panel/schedules');
}
