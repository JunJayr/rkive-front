import { redirect } from 'next/navigation';

export default function AssignmentsPage() {
  redirect('/panel/reviews?queue=nominations');
}
