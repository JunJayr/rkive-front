'use client';

import Link from 'next/link';
import { FiArrowLeft } from 'react-icons/fi';

import Footer from '@/components/common/Footer';
import Sidebar from '@/components/common/Sidebar';
import NotificationsList from '@/components/common/workflow/NotificationsList';
import { StudentRegistrationCard } from '@/components/common/workflow/Registrations';
import Topbar from '@/components/common/workflow/Topbar';
import Layout from '@/components/utils/Layout';

export default function AcademicRegistrationPage() {
  return (
    <Layout>
      <div className="flex min-h-screen bg-[#F4F6FA]">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex-1 px-5 pb-12 pt-24 sm:px-8 md:pt-10 lg:px-12">
            <div className="mx-auto w-full max-w-4xl space-y-6">
              <Topbar notificationsHref="/user#notifications" dashboardHref="/user" />
              <header>
                <Link href="/user" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-[#142F63] hover:underline">
                  <FiArrowLeft size={14} /> Back to dashboard
                </Link>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">RKIVE / Student Registration</p>
                <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#142F63]">Academic Registration</h1>
                <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
                  Choose your department, assigned Adviser, and proponents. This is separate from login
                  account activation: the Adviser approval below is what authorizes the Panel Nomination
                  and defense workflow.
                </p>
              </header>

              <StudentRegistrationCard />

              <NotificationsList limit={5} />
            </div>
          </main>
          <Footer />
        </div>
      </div>
    </Layout>
  );
}
