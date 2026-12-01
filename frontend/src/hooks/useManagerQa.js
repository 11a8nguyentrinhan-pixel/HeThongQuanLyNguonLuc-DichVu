import { useState, useCallback, useEffect, useMemo } from 'react';
import { managerService } from '../services/managerService';

export function useManagerQa(token, setNotice) {
  const [deliverables, setDeliverables] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [qaFilter, setQaFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [reviewModal, setReviewModal] = useState({ open: false, deliverable: null });
  const [closeModal, setCloseModal] = useState({ open: false, project: null });

  const fetchQaData = useCallback(async () => {
    setLoading(true);
    try {
      const { ok, data } = await managerService.getQaWorkspace(token);
      if (ok) {
        setDeliverables(data.deliverables || []);
        setFeedbacks(data.feedbacks || []);
        setProjects(data.projects || []);
      } else {
        setNotice?.({
          type: 'error',
          text: data.message || 'Không thể tải dữ liệu Kiểm duyệt QA & Bàn giao.',
        });
      }
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setLoading(false);
    }
  }, [token, setNotice]);

  useEffect(() => {
    fetchQaData();
  }, [fetchQaData]);

  const stats = useMemo(() => {
    const pendingQa = deliverables.filter((d) => d.qa_status === 'Chờ duyệt').length;
    const passedQa = deliverables.filter((d) => ['Đạt', 'Đạt QA'].includes(d.qa_status)).length;
    const rejectedQa = deliverables.filter((d) =>
      ['Trả lại sửa', 'Chưa đạt'].includes(d.qa_status)
    ).length;
    const openFeedbacks = feedbacks.filter((f) => f.status !== 'Hoàn tất').length;
    const closedProjects = projects.filter((p) => p.status === 'Đã đóng').length;

    return {
      totalDeliverables: deliverables.length,
      pendingQa,
      passedQa,
      rejectedQa,
      openFeedbacks,
      closedProjects,
    };
  }, [deliverables, feedbacks, projects]);

  const filteredDeliverables = useMemo(() => {
    if (qaFilter === 'ALL') return deliverables;
    if (qaFilter === 'Đạt') {
      return deliverables.filter((d) => ['Đạt', 'Đạt QA'].includes(d.qa_status));
    }
    if (qaFilter === 'Trả lại sửa') {
      return deliverables.filter((d) => ['Trả lại sửa', 'Chưa đạt'].includes(d.qa_status));
    }
    return deliverables.filter((d) => d.qa_status === qaFilter);
  }, [deliverables, qaFilter]);

  const handleReviewDeliverable = async (deliverableId, payload) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await managerService.reviewDeliverable(token, deliverableId, payload);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        setReviewModal({ open: false, deliverable: null });
        await fetchQaData();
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

  const handleFeedbackAction = async (feedbackId, action) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await managerService.handleClientFeedback(token, feedbackId, action);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) await fetchQaData();
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseProject = async (projectId, payload) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await managerService.closeProject(token, projectId, payload);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        setCloseModal({ open: false, project: null });
        await fetchQaData();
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
    deliverables,
    filteredDeliverables,
    feedbacks,
    projects,
    stats,
    qaFilter,
    setQaFilter,
    loading,
    submitting,
    reviewModal,
    setReviewModal,
    closeModal,
    setCloseModal,
    fetchQaData,
    handleReviewDeliverable,
    handleFeedbackAction,
    handleCloseProject,
  };
}