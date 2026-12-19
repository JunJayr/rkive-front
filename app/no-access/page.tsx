'use client';

import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';

export default function NoAccessPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F6FA] px-4">
      <div className="w-full max-w-md rounded-xl border border-brandBorder bg-white p-8 text-center shadow-rk">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-brandSurface text-brandNavy">
          <ShieldAlert size={22} aria-hidden />
        </span>
        <h1 className="mt-4 font-serif text-2xl font-bold text-ink">No active workspace role</h1>
        <p className="mt-2 text-sm leading-6 text-mutedSlate">
          Your account has no active role assignment right now. If a role was revoked or expired,
          contact your administrator to restore access.
        </p>
        <Link href="/auth/login" className="rk-btn-primary mt-6 inline-flex">Return to sign in</Link>
      </div>
    </main>
  );
}
