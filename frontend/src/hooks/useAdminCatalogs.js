import { useState, useCallback, useMemo } from 'react';
import { adminService } from '../services/adminService';

export function useAdminCatalogs({ token, setNotice, fetchAuditLogs }) {
  const [catalogs, setCatalogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const [catalogModal, setCatalogModal] = useState({
    open: false,
    mode: 'create', // 'create' | 'edit'
    catalog: null,
  });

  const fetchCatalogs = useCallback(async () => {
    setLoading(true);
    try {
      const { ok, data } = await adminService.getCatalogs(token);
      if (ok) {
        setCatalogs(data.catalogs || []);
      } else {
        setNotice?.({
          type: 'error',
          text: data.message || 'Không thể tải danh mục gói dịch vụ.',
        });
      }
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setLoading(false);
    }
  }, [token, setNotice]);

  const filteredCatalogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return catalogs.filter((c) => {
      if (statusFilter === 'ACTIVE' && !['Đang hoạt động', 'Active'].includes(c.status)) {
        return false;
      }
      if (statusFilter === 'HIDDEN' && c.status !== 'Ẩn / Ngưng cung cấp') {
        return false;
      }
      if (!q) return true;
      return (
        c.service_name?.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q) ||
        c.contract_template?.toLowerCase().includes(q)
      );
    });
  }, [catalogs, statusFilter, searchTerm]);

  const stats = useMemo(() => {
    const active = catalogs.filter((c) => ['Đang hoạt động', 'Active'].includes(c.status)).length;
    const hidden = catalogs.filter((c) => c.status === 'Ẩn / Ngưng cung cấp').length;
    return { total: catalogs.length, active, hidden };
  }, [catalogs]);

  const openCreateModal = () =>
    setCatalogModal({ open: true, mode: 'create', catalog: null });

  const openEditModal = (catalog) =>
    setCatalogModal({ open: true, mode: 'edit', catalog });

  const closeModal = () =>
    setCatalogModal({ open: false, mode: 'create', catalog: null });

  const handleSaveCatalog = async (formData, editCatalogId = null) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = editCatalogId
        ? await adminService.updateCatalog(token, editCatalogId, formData)
        : await adminService.createCatalog(token, formData);

      if (!ok) {
        setNotice?.({ type: 'error', text: data.message || 'Lưu gói dịch vụ thất bại.' });
        return false;
      }

      setNotice?.({ type: 'success', text: data.message });
      closeModal();
      await fetchCatalogs();
      await fetchAuditLogs?.();
      return true;
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (catalog) => {
    const isCurrentlyActive = ['Đang hoạt động', 'Active'].includes(catalog.status);
    const nextStatus = isCurrentlyActive ? 'Ẩn / Ngưng cung cấp' : 'Đang hoạt động';

    const confirmText = isCurrentlyActive
      ? `Ẩn / Ngưng cung cấp gói "${catalog.service_name}" trên Client Portal? Các yêu cầu đã đặt trước đó vẫn giữ nguyên lịch sử và giá gốc.`
      : `Mở bán lại gói "${catalog.service_name}" trên Client Portal?`;

    if (!window.confirm(confirmText)) return;

    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await adminService.toggleCatalogStatus(token, catalog.id, nextStatus);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        await fetchCatalogs();
        await fetchAuditLogs?.();
      }
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setSubmitting(false);
    }
  };

  return {
    catalogs,
    filteredCatalogs,
    stats,
    loading,
    submitting,
    statusFilter,
    setStatusFilter,
    searchTerm,
    setSearchTerm,
    catalogModal,
    fetchCatalogs,
    openCreateModal,
    openEditModal,
    closeModal,
    handleSaveCatalog,
    handleToggleStatus,
  };
}