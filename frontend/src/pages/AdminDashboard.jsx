import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import ProfilePanel from '../components/ProfilePanel';
import { useAuth } from '../context/AuthContext';

import { getAdminMenu, TAB_META } from '../components/admin/adminConfig';
import { useAdminAuditLogs } from '../hooks/useAdminAuditLogs';
import { useAdminStaff } from '../hooks/useAdminStaff';

import AdminOverviewTab from '../components/admin/tabs/AdminOverviewTab';
import StaffAccountsTab from '../components/admin/tabs/StaffAccountsTab';
import ServiceCatalogsTab from '../components/admin/tabs/ServiceCatalogsTab';
import PaymentReconcileTab from '../components/admin/tabs/PaymentReconcileTab';
import AuditLogsTab from '../components/admin/tabs/AuditLogsTab';

import InviteStaffModal from '../components/admin/modals/InviteStaffModal';
import AccountActionModal from '../components/admin/modals/AccountActionModal';
import UpdateRoleModal from '../components/admin/modals/UpdateRoleModal';

import { useAdminCatalogs } from '../hooks/useAdminCatalogs';
import CatalogFormModal from '../components/admin/modals/CatalogFormModal';

import { useAdminReconcile } from '../hooks/useAdminReconcile';
import ReconcileActionModal from '../components/admin/modals/ReconcileActionModal';
import ApiConfigModal from '../components/admin/modals/ApiConfigModal';

export function AdminDashboard() {
  const { user, token } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [notice, setNotice] = useState({ text: '', type: '' });

  const { auditLogs, fetchAuditLogs } = useAdminAuditLogs(token);
  const logs = useAdminAuditLogs(token, setNotice);

  const staff = useAdminStaff({
    token,
    setNotice,
    setActiveTab,
    fetchAuditLogs,
  });
  const cat = useAdminCatalogs({
    token,
    setNotice,
    fetchAuditLogs,
  });
  const rec = useAdminReconcile({
    token,
    setNotice,
    fetchAuditLogs,
  });
  useEffect(() => {
   staff.fetchStaffList();
    cat.fetchCatalogs();
    rec.fetchReconcileData();
    logs.fetchAuditLogs();
    logs.fetchOverviewStats();
  }, [staff.fetchStaffList, cat.fetchCatalogs, rec.fetchReconcileData, logs.fetchAuditLogs, logs.fetchOverviewStats]);

  const menu = getAdminMenu({
    staffCount: staff.staffList.length,
    catalogCount: cat.stats.total,
    reconcileCount: rec.stats.needAction,
  });
  const currentMeta = TAB_META[activeTab] || TAB_META.overview;

  return (
    <DashboardLayout
      portalLabel="WORKSPACE"
      workspaceName="Nori Admin Console"
      breadcrumb={currentMeta.breadcrumb}
      menuItems={menu}
      activeMenu={activeTab}
      onSelectMenu={setActiveTab}
      subtitleTag={currentMeta.tag}
      title={currentMeta.title}
      description={currentMeta.desc}
      onPrimaryAction={() =>
        activeTab === 'catalogs' ? cat.openCreateModal() : staff.setIsInviteOpen(true)
      }
      searchPlaceholder="Tìm tài khoản, mã giao dịch, nhật ký..."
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
        <AdminOverviewTab
          setActiveTab={setActiveTab}
          overviewStats={logs.overviewStats}
          integrations={rec.integrations}
        />
      )}

      {activeTab === 'accounts' && (
        <StaffAccountsTab
          staffList={staff.staffList}
          loadingStaff={staff.loadingStaff}
          setIsInviteOpen={staff.setIsInviteOpen}
          handleResendInvite={staff.handleResendInvite}
          handleCancelInvite={staff.handleCancelInvite}
          openUpdateRoleModal={staff.openUpdateRoleModal}
          openLockOrRestoreModal={staff.openLockOrRestoreModal}
        />
      )}

      {activeTab === 'catalogs' && (
        <ServiceCatalogsTab
          catalogs={cat.filteredCatalogs}
          stats={cat.stats}
          loading={cat.loading}
          submitting={cat.submitting}
          statusFilter={cat.statusFilter}
          setStatusFilter={cat.setStatusFilter}
          searchTerm={cat.searchTerm}
          setSearchTerm={cat.setSearchTerm}
          onOpenCreate={cat.openCreateModal}
          onOpenEdit={cat.openEditModal}
          onToggleStatus={cat.handleToggleStatus}
          onRefresh={cat.fetchCatalogs}
        />
      )}

      {activeTab === 'reconcile' && (
        <PaymentReconcileTab
          payments={rec.filteredPayments}
          integrations={rec.integrations}
          stats={rec.stats}
          statusFilter={rec.statusFilter}
          setStatusFilter={rec.setStatusFilter}
          searchTerm={rec.searchTerm}
          setSearchTerm={rec.setSearchTerm}
          loading={rec.loading}
          submitting={rec.submitting}
          testingKey={rec.testingKey}
          onOpenReconcile={(payment, decision) =>
            rec.setReconcileModal({ open: true, payment, decision })
          }
          onOpenApiModal={(integration) =>
            rec.setApiModal({ open: true, integration })
          }
          onTestIntegration={rec.handleTestIntegration}
          onRefresh={rec.fetchReconcileData}
        />
      )}

        {activeTab === 'logs' && (
        <AuditLogsTab
          auditLogs={logs.auditLogs}
          staffList={staff.staffList}
          submitting={logs.submitting}
          fetchAuditLogs={logs.fetchAuditLogs}
          onCreateBackup={logs.handleCreateBackup}
          onRestoreBackup={logs.handleRestoreBackup}
          onReportIncident={(payload) =>
            logs.handleReportIncident(payload, staff.fetchStaffList)
          }
        />
      )}

      {activeTab === 'profile' && <ProfilePanel user={user} />}

      <InviteStaffModal
        isInviteOpen={staff.isInviteOpen}
        setIsInviteOpen={staff.setIsInviteOpen}
        inviteForm={staff.inviteForm}
        setInviteForm={staff.setInviteForm}
        inviteLoading={staff.inviteLoading}
        handleInviteSubmit={staff.handleInviteSubmit}
      />

      <AccountActionModal
        accountActionModal={staff.accountActionModal}
        setAccountActionModal={staff.setAccountActionModal}
        handleConfirmAccountAction={staff.handleConfirmAccountAction}
      />

      <UpdateRoleModal
        roleModal={staff.roleModal}
        setRoleModal={staff.setRoleModal}
        handleRoleSelectChange={staff.handleRoleSelectChange}
        togglePermissionCheckbox={staff.togglePermissionCheckbox}
        handleConfirmUpdateRole={staff.handleConfirmUpdateRole}
      />
      <CatalogFormModal
        open={cat.catalogModal.open}
        mode={cat.catalogModal.mode}
        catalog={cat.catalogModal.catalog}
        submitting={cat.submitting}
        onClose={cat.closeModal}
        onSubmit={cat.handleSaveCatalog}
      />
      <ReconcileActionModal
        open={rec.reconcileModal.open}
        payment={rec.reconcileModal.payment}
        decision={rec.reconcileModal.decision}
        submitting={rec.submitting}
        onClose={() =>
          rec.setReconcileModal({ open: false, payment: null, decision: 'approve' })
        }
        onSubmit={rec.handleConfirmReconcile}
      />

      <ApiConfigModal
        open={rec.apiModal.open}
        integration={rec.apiModal.integration}
        submitting={rec.submitting}
        onClose={() => rec.setApiModal({ open: false, integration: null })}
        onSubmit={rec.handleSaveIntegration}
      />
    </DashboardLayout>
  );
}