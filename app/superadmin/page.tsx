'use client';

import Link from 'next/link';
import { ArrowUpRight, Database, ListChecks, Settings, Shield, Users } from 'lucide-react';

import Sidebar from '@/components/common/superadmin/Sidebar';
import { Notice } from '@/components/common/Feedback';
import NotificationsList from '@/components/common/workflow/NotificationsList';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import Panel from '@/components/common/workflow/Panel';

const cards = [
  { href: '/superadmin/users', title: 'Accounts & Privileged Access', desc: 'One place for the account directory, privileged roles, account creation, activation and CSV imports. API-enforced role limits remain in effect.', icon: Users },
  { href: '/superadmin/audit-logs', title: 'Security & Audit Logs (Full)', desc: 'Monitor login context, permission changes, user/panel/academic decision events, and administrative activities.', icon: ListChecks },
  { href: '/superadmin/system', title: 'System Configuration', desc: 'Global settings, ISO/template governance context, repository policy governance, and maintenance responsibilities.', icon: Settings },
  { href: '/admin', title: 'Academic Operations (Oversight)', desc: 'View the Research Coordinator workspace for day-to-day academic operations and document management.', icon: Shield },
];

const responsibilities = [
  'User / role management and privileged access',
  'Global / system configuration and academic-year rules (governance)',
  'ISO form and template versioning and numbering governance',
  'Security, audit logs, and permission-change monitoring',
  'Research repository governance and access policies',
  'Maintenance, integrations, backup / recovery procedures',
];

export default function SuperadminPage() {
  return (
    <DashboardShell sidebar={<Sidebar />} notificationsHref="/superadmin#notifications" dashboardHref="/superadmin">
      <DashboardHeader
        eyebrow="System owner"
        title="Superadmin Dashboard"
        subtitle="Controls overall RKIVE system, security, and high-level configuration. Superadmin does not routinely approve student defenses or manuscripts; academic decisions belong to authorized panel / advisers. Exceptional intervention is audited."
      />

      <div className="mb-6">
        <Notice
          tone="warning"
          title="Separation of responsibilities"
          message="System control (Superadmin), academic administration (Admin / Research Coordinator), and academic approval (assigned Adviser / Panelist / Committee Chair) are separated. Use exceptional overrides only with proper justification; actions are logged."
        />
      </div>

      <section aria-label="System administration areas" className="mb-6 grid gap-4 md:grid-cols-2">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.href}
              href={c.href}
              className="rk-card group flex items-start gap-4 p-5 transition hover:border-brandNavy-200 hover:shadow-rk-md"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brandNavy-50 text-brandNavy transition group-hover:bg-brandNavy group-hover:text-white">
                <Icon size={19} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 font-sans text-[15px] font-bold text-ink group-hover:text-brandNavy">
                  {c.title}
                  <ArrowUpRight size={14} className="text-mutedSlate transition group-hover:text-brandNavy" aria-hidden />
                </span>
                <span className="mt-1 block text-sm leading-6 text-mutedSlate">{c.desc}</span>
              </span>
            </Link>
          );
        })}
      </section>

      <Panel
        title={
          <span className="flex items-center gap-2">
            <Database size={16} className="text-brandNavy" aria-hidden /> Superadmin responsibilities
          </span>
        }
        description="Reference list of system-owner duties. Day-to-day academic decisions stay with assigned advisers, panels, Department Heads, and the Dean."
        className="mb-6"
      >
        <ul className="grid gap-x-8 gap-y-2.5 text-sm text-mutedSlate sm:grid-cols-2">
          {responsibilities.map((item) => (
            <li key={item} className="flex gap-2.5">
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brandGold" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </Panel>

      <section id="notifications">
        <NotificationsList limit={6} />
      </section>
    </DashboardShell>
  );
}
