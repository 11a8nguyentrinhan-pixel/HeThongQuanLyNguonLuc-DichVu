import { useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import ProfilePanel from '../components/ProfilePanel';
import { useAuth } from '../context/AuthContext';

import { getMemberMenu, MEMBER_TAB_META } from '../components/member/memberConfig';
import { useMemberWorkspace } from '../hooks/useMemberWorkspace';

import MemberOverviewTab from '../components/member/tabs/MemberOverviewTab';
import MemberTasksTab from '../components/member/tabs/MemberTasksTab';
import MemberTimesheetTab from '../components/member/tabs/MemberTimesheetTab';
import MemberDeliverablesTab from '../components/member/tabs/MemberDeliverablesTab';

import ReportBlockModal from '../components/member/modals/ReportBlockModal';
import SubmitDeliverableModal from '../components/member/modals/SubmitDeliverableModal';
import ManualTimesheetModal from '../components/member/modals/ManualTimesheetModal';

export function MemberDashboard() {
  const { user, token } = useAuth();
  const [activeTab, setActiveTab] = useState('tasks');
  const [notice, setNotice] = useState({ text: '', type: '' });

  const mb = useMemberWorkspace(token, setNotice);

  const menu = getMemberMenu({
    activeTaskCount: mb.stats.activeTaskCount,
    qaAlertCount: mb.stats.qaAlertCount,
  });
  const currentMeta = MEMBER_TAB_META[activeTab] || MEMBER_TAB_META.tasks;

  return (
    <DashboardLayout
      portalLabel="WORKSPACE"
      workspaceName="Nori Delivery Team"
      breadcrumb={currentMeta.breadcrumb}
      menuItems={menu}
      activeMenu={activeTab}
      onSelectMenu={setActiveTab}
      subtitleTag={currentMeta.tag}
      title={
        activeTab === 'overview'
          ? `Xin chào, ${user?.full_name || 'Member'}`
          : currentMeta.title
      }
      description={currentMeta.desc}
      primaryActionText={mb.activeTimer ? '● Đang bấm giờ (Xem)' : '+ Bắt đầu ghi giờ làm'}
      onPrimaryAction={() =>
        mb.activeTimer
          ? setActiveTab('timesheet')
          : mb.setTimesheetModal({ open: true, defaultTaskId: '' })
      }
      searchPlaceholder="Tìm dự án, yêu cầu, công việc..."
    >
      {notice.text && (
        <div
          className={`mb-5 rounded-xl border px-4 py-3 text-xs font-medium ${
            notice.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {activeTab === 'overview' && (
        <MemberOverviewTab
          kpiScore={mb.kpiScore}
          stats={mb.stats}
          tasks={mb.tasks}
          activeTimer={mb.activeTimer}
          onOpenTasks={() => setActiveTab('tasks')}
          onOpenTimesheet={() => setActiveTab('timesheet')}
        />
      )}

      {activeTab === 'tasks' && (
        <MemberTasksTab
          tasks={mb.filteredTasks}
          statusFilter={mb.statusFilter}
          setStatusFilter={mb.setStatusFilter}
          loading={mb.loading}
          submitting={mb.submitting}
          onAcceptOrResume={mb.handleAcceptOrResume}
          onOpenBlockModal={(task) => mb.setBlockModal({ open: true, task })}
          onOpenSubmitModal={(task) => mb.setSubmitModal({ open: true, task })}
          onOpenTimerModal={(taskId) =>
            mb.setTimesheetModal({ open: true, defaultTaskId: taskId })
          }
          onRefresh={mb.fetchWorkspace}
        />
      )}

      {activeTab === 'timesheet' && (
        <MemberTimesheetTab
          timesheets={mb.timesheets}
          activeTimer={mb.activeTimer}
          submitting={mb.submitting}
          onStopTimer={mb.handleStopTimer}
          onOpenNewTimer={(taskId) =>
            mb.setTimesheetModal({ open: true, defaultTaskId: taskId })
          }
        />
      )}

      {activeTab === 'deliverables' && (
        <MemberDeliverablesTab
          deliverables={mb.deliverables}
          submitting={mb.submitting}
          onHandoverDeliverable={mb.handleHandoverDeliverable}
        />
      )}

      {activeTab === 'profile' && <ProfilePanel user={user} />}

      <ReportBlockModal
        open={mb.blockModal.open}
        task={mb.blockModal.task}
        submitting={mb.submitting}
        onClose={() => mb.setBlockModal({ open: false, task: null })}
        onSubmit={mb.handleReportBlocked}
      />

      <SubmitDeliverableModal
        open={mb.submitModal.open}
        task={mb.submitModal.task}
        submitting={mb.submitting}
        onClose={() => mb.setSubmitModal({ open: false, task: null })}
        onSubmit={mb.handleSubmitDeliverable}
      />

      <ManualTimesheetModal
        open={mb.timesheetModal.open}
        tasks={mb.tasks}
        defaultTaskId={mb.timesheetModal.defaultTaskId}
        hasActiveTimer={Boolean(mb.activeTimer)}
        submitting={mb.submitting}
        onClose={() => mb.setTimesheetModal({ open: false, defaultTaskId: '' })}
        onStartTimer={mb.handleStartTimer}
        onManualSubmit={mb.handleManualTimesheet}
      />
    </DashboardLayout>
  );
}