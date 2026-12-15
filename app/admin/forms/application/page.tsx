'use client';

import { ClipboardList } from 'lucide-react';

import Sidebar from '@/components/common/admin/Sidebar';
import TemplateRevisionForm from '@/components/common/admin/TemplateRevisionForm';
import DashboardHeader from '@/components/common/workflow/DashboardHeader';
import DashboardShell from '@/components/common/workflow/DashboardShell';
import { useAdminUpdateApplicationTemplateMutation } from '@/redux/features/authApiSlice';

export default function AdminApplicationFormPage() {
  const [updateTemplate] = useAdminUpdateApplicationTemplateMutation();

  return (
    <DashboardShell sidebar={<Sidebar />} notificationsHref="/admin#notifications" dashboardHref="/admin" maxWidth="max-w-3xl">
      <DashboardHeader
        eyebrow="Administration · ISO forms"
        title="ISO Application Form Template"
        subtitle="Update revision metadata for the defense application DOCX template and download the generated file."
      />
      <TemplateRevisionForm
        icon={ClipboardList}
        updateTemplate={(args) => updateTemplate(args).unwrap()}
        errorFallback="Failed to update the application template."
        filename="template_application.docx"
      />
    </DashboardShell>
  );
}
