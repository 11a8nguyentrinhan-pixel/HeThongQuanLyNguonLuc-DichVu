import { useState, useCallback, useEffect } from 'react';
import { managerService } from '../services/managerService';

export function useManagerProjects(token, setNotice) {
  const [readyContracts, setReadyContracts] = useState([]);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // State quản lý trao đổi tiến độ 2 chiều với Client
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);

  const [projectModal, setProjectModal] = useState({
    open: false,
    mode: 'create', // 'create' | 'edit'
    contract: null,
    project: null,
  });

  const [taskModal, setTaskModal] = useState({
    open: false,
    mode: 'create', // 'create' | 'edit'
    project: null,
    task: null,
  });

  const fetchProjectData = useCallback(async () => {
    setLoading(true);
    try {
      const { ok, data } = await managerService.getProjectWorkspace(token);
      if (ok) {
        const list = data.projects || [];
        setReadyContracts(data.readyContracts || []);
        setProjects(list);
        setTasks(data.tasks || []);
        setMembers(data.members || []);
        setSelectedProjectId((prev) =>
          prev && list.some((p) => p.id === prev) ? prev : list[0]?.id || null
        );
      } else {
        setNotice?.({
          type: 'error',
          text: data.message || 'Không thể tải dữ liệu Dự án & Phân công.',
        });
      }
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setLoading(false);
    }
  }, [token, setNotice]);

  useEffect(() => {
    fetchProjectData();
  }, [fetchProjectData]);

  const fetchMessages = useCallback(
    async (projectId) => {
      if (!projectId) {
        setMessages([]);
        return;
      }
      setLoadingMessages(true);
      try {
        const { ok, data } = await managerService.getProjectMessages(token, projectId);
        if (ok) {
          setMessages(data.messages || []);
          setProjects((prev) =>
            prev.map((p) => (p.id === projectId ? { ...p, unread_messages: 0 } : p))
          );
        }
      } catch (err) {
        console.error('Lỗi tải tin nhắn dự án (Manager):', err);
      } finally {
        setLoadingMessages(false);
      }
    },
    [token]
  );

  useEffect(() => {
    fetchMessages(selectedProjectId);
  }, [selectedProjectId, fetchMessages]);

  const openCreateProjectModal = (contract) =>
    setProjectModal({ open: true, mode: 'create', contract, project: null });

  const openEditProjectModal = (project) =>
    setProjectModal({ open: true, mode: 'edit', contract: null, project });

  const closeProjectModal = () =>
    setProjectModal({ open: false, mode: 'create', contract: null, project: null });

  const openCreateTaskModal = (project) =>
    setTaskModal({ open: true, mode: 'create', project, task: null });

  const openEditTaskModal = (project, task) =>
    setTaskModal({ open: true, mode: 'edit', project, task });

  const closeTaskModal = () =>
    setTaskModal({ open: false, mode: 'create', project: null, task: null });

  const handleSaveProject = async (payload, editProjectId = null) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = editProjectId
        ? await managerService.updateProject(token, editProjectId, payload)
        : await managerService.createProject(token, payload);

      if (!ok) {
        setNotice?.({ type: 'error', text: data.message || 'Lưu dự án thất bại.' });
        return false;
      }
      setNotice?.({ type: 'success', text: data.message });
      closeProjectModal();
      await fetchProjectData();
      if (data.projectId) setSelectedProjectId(Number(data.projectId));
      return true;
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveTask = async (payload, editTaskId = null) => {
    setSubmitting(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = editTaskId
        ? await managerService.updateTask(token, editTaskId, payload)
        : await managerService.createTask(token, payload);

      if (!ok) {
        setNotice?.({ type: 'error', text: data.message || 'Lưu Task thất bại.' });
        return false;
      }
      setNotice?.({ type: 'success', text: data.message });
      closeTaskModal();
      await fetchProjectData();
      return true;
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendMessage = async (projectId, content) => {
    const trimmed = (content || '').trim();
    if (!trimmed) return false;

    setSendingMessage(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await managerService.sendProjectMessage(token, projectId, trimmed);
      if (!ok) {
        setNotice?.({ type: 'error', text: data.message || 'Gửi phản hồi thất bại.' });
        return false;
      }
      await fetchMessages(projectId);
      return true;
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
      return false;
    } finally {
      setSendingMessage(false);
    }
  };

  return {
    readyContracts,
    projects,
    tasks,
    members,
    selectedProjectId,
    setSelectedProjectId,
    loading,
    submitting,
    messages,
    loadingMessages,
    sendingMessage,
    projectModal,
    taskModal,
    fetchProjectData,
    fetchMessages,
    openCreateProjectModal,
    openEditProjectModal,
    closeProjectModal,
    openCreateTaskModal,
    openEditTaskModal,
    closeTaskModal,
    handleSaveProject,
    handleSaveTask,
    handleSendMessage,
  };
}