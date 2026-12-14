import { useState, useCallback, useMemo } from 'react';
import { adminService } from '../services/adminService';

export function useAdminReconcile({ token, setNotice, fetchAuditLogs }) {
  const [payments, setPayments] = useState([]);
  const [integrations, setIntegrations] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [testingKey, setTestingKey] = useState('');

  const [reconcileModal, setReconcileModal] = useState({
    open: false,
    payment: null,
    decision: 'approve', // 'approve' | 'reject'
  });

  const [apiModal, setApiModal] = useState({
    open: false,
    integration: null,
  });

  const fetchReconcileData = useCallback(async () => {
    setLoading(true);
    try {
      const { ok, data } = await adminService.getReconcileWorkspace(token);
      if (ok) {
        setPayments(data.payments || []);
        setIntegrations(data.integrations || []);
      } else {
        setNotice?.({
          type: 'error',
          text: data.message || 'Không thể tải dữ liệu đối soát & tích hợp API.',
        });
      }
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setLoading(false);
    }
  }, [token, setNotice]);

  const stats = useMemo(() => {
    const needAction = payments.filter((p) =>
      ['Chờ đối soát', 'Lỗi / Thiếu tiền'].includes(p.status)
    ).length;
    const paidAmount = payments
      .filter((p) => p.status === 'Đã thanh toán')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const pendingAmount = payments
      .filter((p) => p.status !== 'Đã thanh toán')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const activeGateways = integrations.filter((i) => i.status === 'Đang kết nối').length;

    return {
      totalPayments: payments.length,
      needAction,
      paidAmount,
      pendingAmount,
      activeGateways,
      totalGateways: integrations.length,
    };
  }, [payments, integrations]);

  const filteredPayments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.contract_code?.toLowerCase().includes(q) ||
        p.transaction_code?.toLowerCase().includes(q) ||
        p.client_name?.toLowerCase().includes(q) ||
        p.project_name?.toLowerCase().includes(q)
      );
    });
  }, [payments, statusFilter, searchTerm]);

  const handleConfirmReconcile = async (paymentId, payload) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await adminService.reconcilePayment(token, paymentId, payload);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        setReconcileModal({ open: false, payment: null, decision: 'approve' });
        await fetchReconcileData();
        await fetchAuditLogs?.();
        return { ok: true };
      }
      return { ok: false, message: data.message || 'Xác nhận đối soát thất bại.' };
    } catch (err) {
      const msg = err.message || 'Lỗi kết nối máy chủ.';
      setNotice?.({ type: 'error', text: msg });
      return { ok: false, message: msg };
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveIntegration = async (payload) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await adminService.saveApiIntegration(token, payload);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        setApiModal({ open: false, integration: null });
        await fetchReconcileData();
        await fetchAuditLogs?.();
        return true;
      }
      return false;
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleTestIntegration = async (integration) => {
    setTestingKey(integration.provider_key);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await adminService.testApiIntegration(token, {
        provider_key: integration.provider_key,
        provider_name: integration.provider_name,
        api_endpoint: integration.api_endpoint,
      });
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      await fetchAuditLogs?.();
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kiểm tra kết nối.' });
    } finally {
      setTestingKey('');
    }
  };

  return {
    payments,
    filteredPayments,
    integrations,
    stats,
    statusFilter,
    setStatusFilter,
    searchTerm,
    setSearchTerm,
    loading,
    submitting,
    testingKey,
    reconcileModal,
    setReconcileModal,
    apiModal,
    setApiModal,
    fetchReconcileData,
    handleConfirmReconcile,
    handleSaveIntegration,
    handleTestIntegration,
  };
}