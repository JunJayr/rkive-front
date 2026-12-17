import { redirect } from 'next/navigation';

/**
 * The generic create-account page is retired: new applicants must submit a
 * student or panel registration that is approved *before* any login account
 * is created. Send returning visitors to sign-in, where both registration
 * options are offered.
 */
export default function LegacyRegisterPage() {
  redirect('/auth/login');
}
