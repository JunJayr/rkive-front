'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import Sidebar from '@/components/common/Sidebar';
import NotificationsList from '@/components/common/workflow/NotificationsList';
import { StudentRegistrationCard } from '@/components/common/workflow/Registrations';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Layout from '@/components/utils/Layout';

export default function AcademicRegistrationPage() {
  return (
    <Layout>
      <DashboardShell sidebar={<Sidebar />} notificationsHref="/user#notifications" dashboardHref="/user" maxWidth="max-w-4xl">
        <Link href="/user" className="rk-link mb-4 inline-flex items-center gap-1.5 !text-xs">
          <ArrowLeft size={13} aria-hidden /> Back to dashboard
        </Link>
        <DashboardHeader
          eyebrow="Student registration"
          title="Academic Registration"
          subtitle="Choose your department, assigned Adviser, and proponents. This is separate from login account activation: the Adviser approval below is what authorizes the Panel Nomination and defense workflow."
        />
        <div className="space-y-6">
          <StudentRegistrationCard />
          <NotificationsList limit={5} />
        </div>
      </DashboardShell>
    </Layout>
  );
}
