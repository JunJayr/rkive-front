'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import Spinner from '@/components/common/Spinner';

/** Redirects legacy role-specific faculty URLs into the unified workspace. */
export default function LegacyFacultyRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/faculty');
  }, [router]);
  return (
    <div role="status" aria-label="Opening faculty workspace" className="flex min-h-screen items-center justify-center bg-[#F4F6FA]">
      <Spinner />
    </div>
  );
}
