import React, { useState } from 'react';
import { ComplaintPreviewProvider, useComplaintPreview } from '../preview/complaintPreviewStore';
import { PreviewBanner } from '../preview/components/PreviewBanner';
import { PreviewRoleSwitcher } from '../preview/components/PreviewRoleSwitcher';
import { WorkflowDiagramModal } from '../preview/components/WorkflowDiagramModal';
import { CitizenSubmitPreview } from '../preview/screens/CitizenSubmitPreview';
import { CitizenMyComplaintsPreview } from '../preview/screens/CitizenMyComplaintsPreview';
import { NagarSevakManagementPreview } from '../preview/screens/NagarSevakManagementPreview';
import { EngineerAssignedPreview } from '../preview/screens/EngineerAssignedPreview';
import { OfficerMonitoringPreview } from '../preview/screens/OfficerMonitoringPreview';
import { AdminMonitoringPreview } from '../preview/screens/AdminMonitoringPreview';

const ComplaintPreviewContent: React.FC = () => {
  const { activeScreen } = useComplaintPreview();
  const [workflowOpen, setWorkflowOpen] = useState(false);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <PreviewBanner onOpenWorkflow={() => setWorkflowOpen(true)} />
      <PreviewRoleSwitcher />

      <div className="animate-fade-in">
        {activeScreen === 'CITIZEN_SUBMIT' && <CitizenSubmitPreview />}
        {activeScreen === 'CITIZEN_MY_COMPLAINTS' && <CitizenMyComplaintsPreview />}
        {activeScreen === 'NAGAR_SEVAK_MANAGE' && <NagarSevakManagementPreview />}
        {activeScreen === 'ENGINEER_ASSIGNED' && <EngineerAssignedPreview />}
        {activeScreen === 'OFFICER_MONITOR' && <OfficerMonitoringPreview />}
        {activeScreen === 'ADMIN_MONITOR' && <AdminMonitoringPreview />}
      </div>

      <WorkflowDiagramModal open={workflowOpen} onClose={() => setWorkflowOpen(false)} />
    </div>
  );
};

export const ComplaintPreviewPage: React.FC = () => (
  <ComplaintPreviewProvider>
    <ComplaintPreviewContent />
  </ComplaintPreviewProvider>
);
