import { redirect } from 'next/navigation';

/** Legacy groups route — assigned students now live at /panel/students. */
export default function LegacyPanelGroupsPage() {
  redirect('/faculty/students');
}
