'use client';

import Link from 'next/link';
import { FiArrowLeft } from 'react-icons/fi';

import Footer from '@/components/common/Footer';
import PanelSidebar from '@/components/common/panel/Sidebar';
import NotificationsList from '@/components/common/workflow/NotificationsList';
import { PanelRegistrationCard } from '@/components/common/workflow/Registrations';
import Topbar from '@/components/common/workflow/Topbar';

export default function PanelRegistrationPage() {
  return (
    <div className="flex min-h-screen bg-[#F4F6FA]">
      <PanelSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 px-5 pb-16 pt-24 sm:px-8 md:pt-10">
          <div className="mx-auto w-full max-w-4xl space-y-6">
            <Topbar notificationsHref="/panel#notifications" dashboardHref="/panel" />
            <header>
              <Link href="/panel" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-[#142F63] hover:underline">
                <FiArrowLeft size={14} /> Panel workspace
              </Link>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">RKIVE / Panel Registration</p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#142F63]">Panel Member Registration</h1>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
                Register with your e-signature. Department Head approval is required before you can
                accept panel invitations or participate in defense reviews.
              </p>
            </header>

            <PanelRegistrationCard />
            <NotificationsList limit={5} />
          </div>
        </main>
        <Footer />
      </div>
    </div>
  );
}
