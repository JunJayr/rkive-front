import { redirect } from 'next/navigation';

export default function AssignmentsPage() {
  redirect('/panel/students?tab=assignments');
}
