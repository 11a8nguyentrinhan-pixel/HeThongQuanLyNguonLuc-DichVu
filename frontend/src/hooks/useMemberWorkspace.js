import { useState, useCallback, useEffect, useMemo } from 'react';
import { memberService } from '../services/memberService';

export function useMemberWorkspace(token, setNotice) {
  const [kpiScore, setKpiScore] = useState(0);
  const [tasks, setTasks] = useState([]);
  const [timesheets, setTimesheets] = useState([]);
  const [deliverables, setDeliverables] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [blockModal, setBlockModal] = useState({ open: false, task: null });
  const [submitModal, setSubmitModal] = useState({ open: false, task: null });
  const [timesheetModal, setTimesheetModal] = useState({ open: false, defaultTaskId: '' });

  const fetchWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const { ok, data } = await memberService.getWorkspace(token);
      if (ok) {
        setKpiScore(data.kpi_score ?? 0);
        setTasks(data.tasks || []);
        setTimesheets(data.timesheets || []);
        setDeliverables(data.deliverables || []);
      } else {
        setNotice?.({
          type: 'error',
          text: data.message || 'Không thể tải danh sách công việc.',
        });
      }
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setLoading(false);
    }
  }, [token, setNotice]);

  useEffect(() => {
    fetchWorkspace();
  }, [fetchWorkspace]);

  const activeTimer = useMemo(
    () => timesheets.find((ts) => !ts.end_time) || null,
    [timesheets]
  );

  const stats = useMemo(() => {
    const activeTasks = tasks.filter((t) => !['Hoàn thành', 'Đã đóng'].includes(t.status));
    const totalHours = timesheets.reduce((sum, ts) => sum + Number(ts.duration_hours || 0), 0);
    const qaNeedsFix = deliverables.filter((d) =>
      ['Trả lại sửa', 'Chưa đạt'].includes(d.qa_status)
    ).length;
    const qaApproved = deliverables.filter(
      (d) => ['Đạt', 'Đạt QA'].includes(d.qa_status) && d.task_status !== 'Đã đóng'
    ).length;

    return {
      totalTasks: tasks.length,
      activeTaskCount: activeTasks.length,
      newTasks: tasks.filter((t) => t.status === 'Mới tạo').length,
      inProgress: tasks.filter((t) => t.status === 'Đang làm').length,
      blocked: tasks.filter((t) => t.status === 'Bị chặn').length,
      waitingReview: tasks.filter((t) => t.status === 'Chờ duyệt').length,
      totalHours: Number(totalHours.toFixed(2)),
      qaAlertCount: qaNeedsFix + qaApproved,
    };
  }, [tasks, timesheets, deliverables]);

  const filteredTasks = useMemo(() => {
    if (statusFilter === 'ALL') return tasks;
    return tasks.filter((t) => t.status === statusFilter);
  }, [tasks, statusFilter]);

  const handleAcceptOrResume = async (task) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await memberService.updateTaskStatus(token, task.id, {
        status: 'Đang làm',
      });
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) await fetchWorkspace();
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportBlocked = async (taskId, blockedReason) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await memberService.updateTaskStatus(token, taskId, {
        status: 'Bị chặn',
        blocked_reason: blockedReason,
      });
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        setBlockModal({ open: false, task: null });
        await fetchWorkspace();
        return true;
      }
      return false;
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartTimer = async (taskId, workNote) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await memberService.startTimesheet(token, {
        task_id: taskId,
        work_note: workNote,
      });
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        setTimesheetModal({ open: false, defaultTaskId: '' });
        await fetchWorkspace();
        return true;
      }
      return false;
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleStopTimer = async (timesheetId, workNote) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await memberService.stopTimesheet(token, timesheetId, {
        work_note: workNote,
      });
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) await fetchWorkspace();
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualTimesheet = async (payload) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await memberService.logManualTimesheet(token, payload);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        setTimesheetModal({ open: false, defaultTaskId: '' });
        await fetchWorkspace();
        return true;
      }
      return false;
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitDeliverable = async (taskId, formData) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await memberService.submitDeliverable(token, taskId, formData);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        setSubmitModal({ open: false, task: null });
        await fetchWorkspace();
        return true;
      }
      return false;
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleHandoverDeliverable = async (deliverableId, sourceCodeUrl) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await memberService.handoverDeliverable(
        token,
        deliverableId,
        sourceCodeUrl
      );
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) await fetchWorkspace();
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return {
    kpiScore,
    tasks,
    filteredTasks,
    timesheets,
    deliverables,
    activeTimer,
    stats,
    statusFilter,
    setStatusFilter,
    loading,
    submitting,
    blockModal,
    setBlockModal,
    submitModal,
    setSubmitModal,
    timesheetModal,
    setTimesheetModal,
    fetchWorkspace,
    handleAcceptOrResume,
    handleReportBlocked,
    handleStartTimer,
    handleStopTimer,
    handleManualTimesheet,
    handleSubmitDeliverable,
    handleHandoverDeliverable,
  };
}