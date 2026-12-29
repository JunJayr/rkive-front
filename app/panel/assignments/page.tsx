import { redirect } from 'next/navigation';

export default function AssignmentsPage() {
  redirect('/faculty/academic-requests?queue=nominations');
}
