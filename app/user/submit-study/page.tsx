import type { Metadata } from 'next';
import SubmitForm from './SubmitForm';

export const metadata: Metadata = {
  title: 'RKIVE | Submit Manuscript',
  description: 'Submit your completed research manuscript to the RKIVE academic repository.',
};

export default function Page() {
  return <SubmitForm />;
}
