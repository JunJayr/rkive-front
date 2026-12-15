'use client';

import { Users } from 'lucide-react';

import Sidebar from '@/components/common/admin/Sidebar';
import TemplateRevisionForm from '@/components/common/admin/TemplateRevisionForm';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import { useAdminUpdatePanelTemplateMutation } from '@/redux/features/authApiSlice';

export default function AdminPanelNominationFormPage() {
  const [updateTemplate] = useAdminUpdatePanelTemplateMutation();

  return (
    <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin" maxWidth="max-w-3xl">
      <DashboardHeader
        eyebrow="Administration · ISO forms"
        title="ISO Panel Nomination Template"
        subtitle="Update revision metadata for the panel nomination DOCX template and download the generated file."
      />
      <TemplateRevisionForm
        icon={Users}
        updateTemplate={(args) => updateTemplate(args).unwrap()}
        errorFallback="Failed to update the panel nomination template."
        filename="template_panel.docx"
      />
    </DashboardShell>
  );
}
