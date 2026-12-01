import { useState, useCallback, useEffect, useMemo } from 'react';
import { managerService } from '../services/managerService';

const getTodayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

export function useManagerMonitor(token, setNotice) {
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [timesheets, setTimesheets] = useState([]);
  const [projectFilter, setProjectFilter] = useState('ALL');
  const [memberFilter, setMemberFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [resolveModal, setResolveModal] = useState({ open: false, task: null });
  const [kpiModal, setKpiModal] = useState({ open: false, task: null });

  const fetchMonitorData = useCallback(async () => {
    setLoading(true);
    try {
      const { ok, data } = await managerService.getMonitorData(token);
      if (ok) {
        setProjects(data.projects || []);
        setTasks(data.tasks || []);
        setMembers(data.members || []);
        setTimesheets(data.timesheets || []);
      } else {
        setNotice?.({
          type: 'error',
          text: data.message || 'Không thể tải dữ liệu Giám sát Kanban & KPI.',
        });
      }
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setLoading(false);
    }
  }, [token, setNotice]);

  useEffect(() => {
    fetchMonitorData();
  }, [fetchMonitorData]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (projectFilter !== 'ALL' && String(t.project_id) !== projectFilter) return false;
      if (
        memberFilter !== 'ALL' &&
        t.member_id !== memberFilter &&
        t.backup_member_id !== memberFilter
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, projectFilter, memberFilter]);

  const filteredTimesheets = useMemo(() => {
    return timesheets.filter((ts) => {
      if (projectFilter !== 'ALL' && String(ts.project_id) !== projectFilter) return false;
      if (memberFilter !== 'ALL' && ts.member_id !== memberFilter) return false;
      return true;
    });
  }, [timesheets, projectFilter, memberFilter]);

  const stats = useMemo(() => {
    const today = getTodayLocal();
    const blockedCount = tasks.filter((t) => t.status === 'Bị chặn').length;
    const overdueCount = tasks.filter(
      (t) =>
        !['Hoàn thành', 'Đã đóng'].includes(t.status) &&
        t.due_date &&
        t.due_date < today
    ).length;
    const activeTimers = timesheets.filter((ts) => !ts.end_time).length;
    const totalHours = timesheets.reduce((sum, ts) => sum + Number(ts.duration_hours || 0), 0);

    return {
      totalTasks: tasks.length,
      blockedCount,
      overdueCount,
      waitingQa: tasks.filter((t) => t.status === 'Chờ duyệt').length,
      activeTimers,
      totalHours: Number(totalHours.toFixed(2)),
    };
  }, [tasks, timesheets]);

  const handleResolveTask = async (taskId, payload) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await managerService.resolveBlockedTask(token, taskId, payload);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        setResolveModal({ open: false, task: null });
        await fetchMonitorData();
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

  const handleAdjustKpi = async (taskId, payload) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await managerService.adjustTaskKpi(token, taskId, payload);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) {
        setKpiModal({ open: false, task: null });
        await fetchMonitorData();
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

  const handleUpdateRisk = async (projectId, riskText) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await managerService.updateWeeklyRisk(token, projectId, riskText);
      setNotice?.({ type: ok ? 'success' : 'error', text: data.message });
      if (ok) await fetchMonitorData();
      return ok;
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  return {
    projects,
    tasks,
    filteredTasks,
    members,
    timesheets,
    filteredTimesheets,
    stats,
    projectFilter,
    setProjectFilter,
    memberFilter,
    setMemberFilter,
    loading,
    submitting,
    resolveModal,
    setResolveModal,
    kpiModal,
    setKpiModal,
    fetchMonitorData,
    handleResolveTask,
    handleAdjustKpi,
    handleUpdateRisk,
  };
}