import { redirect } from 'next/navigation';

export default async function EvaluationPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/panel/students/${(await params).id}#history`);
}
