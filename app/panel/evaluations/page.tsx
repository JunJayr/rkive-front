import { redirect } from 'next/navigation';

export default function EvaluationsPage() {
  redirect('/panel/students?role=panelist');
}
