import { redirect } from 'next/navigation';

export default async function EvaluationPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/faculty/students/${(await params).id}#history`);
}
