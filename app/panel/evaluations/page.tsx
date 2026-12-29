import { redirect } from 'next/navigation';

export default function EvaluationsPage() {
  redirect('/faculty/students?role=panelist');
}
