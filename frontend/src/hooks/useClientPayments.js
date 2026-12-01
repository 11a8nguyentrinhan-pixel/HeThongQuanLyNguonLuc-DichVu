import { useState, useCallback, useEffect, useMemo } from 'react';
import { clientService } from '../services/clientService';

export function useClientPayments(token, setNotice) {
  const [contracts, setContracts] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [payModal, setPayModal] = useState({
    open: false,
    payment: null,
    defaultMode: 'gateway', // 'gateway' | 'manual_reconcile'
  });

  const [receiptModal, setReceiptModal] = useState({
    open: false,
    payment: null,
  });
  const [gateways, setGateways] = useState([]);

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    try {
      const { ok, data } = await clientService.getMyPayments(token);
      if (ok) {
        setContracts(data.contracts || []);
        setPayments(data.payments || []);
        setGateways(data.paymentGateways || []);
      } else {
        setNotice?.({
          type: 'error',
          text: data.message || 'Không thể tải danh sách thanh toán.',
        });
      }
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setLoading(false);
    }
  }, [token, setNotice]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const stats = useMemo(() => {
    const totalPaid = payments
      .filter((p) => p.status === 'Đã thanh toán')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const totalRemaining = payments
      .filter((p) => p.status !== 'Đã thanh toán')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const pendingCount = payments.filter((p) =>
      ['Chờ thanh toán', 'Lỗi / Thiếu tiền'].includes(p.status)
    ).length;
    const reconcilingCount = payments.filter((p) => p.status === 'Chờ đối soát').length;

    return {
      totalPaid,
      totalRemaining,
      pendingCount,
      reconcilingCount,
    };
  }, [payments]);

  const openPayModal = (payment, defaultMode = 'gateway') => {
    setPayModal({ open: true, payment, defaultMode });
    fetchPayments(); // Tự đồng bộ cấu hình cổng mới nhất từ Admin
  };

  const closePayModal = () =>
    setPayModal({ open: false, payment: null, defaultMode: 'gateway' });

  const handleSubmitPayment = async (paymentId, formData) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await clientService.submitPayment(token, paymentId, formData);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        closePayModal();
        await fetchPayments();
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

  return {
    contracts,
    payments,
    gateways,
    stats,
    loading,
    submitting,
    payModal,
    receiptModal,
    setReceiptModal,
    fetchPayments,
    openPayModal,
    closePayModal,
    handleSubmitPayment,
  };
}