import { useState, useCallback } from 'react';
import { adminService } from '../services/adminService';

export function useAdminAuditLogs(token, setNotice) {
  const [auditLogs, setAuditLogs] = useState([]);
  const [overviewStats, setOverviewStats] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [submitting, setSubmitting] = useState(false);

  const fetchAuditLogs = useCallback(
    async (category = categoryFilter) => {
      try {
        const { ok, data } = await adminService.getAuditLogs(token, category);
        if (ok) setAuditLogs(data.logs || []);
      } catch (err) {
        console.error('Lỗi tải audit logs:', err);
      }
    },
    [token, categoryFilter]
  );

  const fetchOverviewStats = useCallback(async () => {
    try {
      const { ok, data } = await adminService.getOverviewStats(token);
      if (ok) setOverviewStats(data.overview || null);
    } catch (err) {
      console.error('Lỗi tải thống kê tổng quan:', err);
    }
  }, [token]);

  const handleCreateBackup = async (note = '') => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await adminService.createBackup(token, note);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        await Promise.all([fetchAuditLogs('ALL'), fetchOverviewStats()]);
      }
      return ok;
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối khi tạo Backup.' });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreBackup = async (logId, reason = '') => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await adminService.restoreBackup(token, { log_id: logId, reason });
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) await fetchAuditLogs('ALL');
      return ok;
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối khi phục hồi Backup.' });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportIncident = async (payload, onAfterLock) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await adminService.reportIncident(token, payload);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        await Promise.all([fetchAuditLogs('ALL'), fetchOverviewStats()]);
        if (payload.lock_suspect) onAfterLock?.();
      }
      return ok;
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối khi lưu sự cố.' });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  return {
    auditLogs,
    overviewStats,
    categoryFilter,
    setCategoryFilter,
    submitting,
    fetchAuditLogs,
    fetchOverviewStats,
    handleCreateBackup,
    handleRestoreBackup,
    handleReportIncident,
  };
}