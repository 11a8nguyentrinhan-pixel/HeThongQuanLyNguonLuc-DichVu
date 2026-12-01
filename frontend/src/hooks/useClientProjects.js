import { useState, useCallback, useEffect } from 'react';
import { clientService } from '../services/clientService';

export function useClientProjects(token, setNotice) {
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const { ok, data } = await clientService.getMyProjects(token);
      if (ok) {
        const list = data.projects || [];
        setProjects(list);
        setSelectedProjectId((prev) =>
          prev && list.some((p) => p.id === prev) ? prev : list[0]?.id || null
        );
      } else {
        setNotice?.({
          type: 'error',
          text: data.message || 'Không thể tải danh sách dự án của bạn.',
        });
      }
    } catch (err) {
      setNotice?.({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setLoading(false);
    }
  }, [token, setNotice]);

  const fetchMessages = useCallback(
    async (projectId) => {
      if (!projectId) {
        setMessages([]);
        return;
      }
      setLoadingMessages(true);
      try {
        const { ok, data } = await clientService.getProjectMessages(token, projectId);
        if (ok) {
          setMessages(data.messages || []);
          setProjects((prev) =>
            prev.map((p) => (p.id === projectId ? { ...p, unread_messages: 0 } : p))
          );
        }
      } catch (err) {
        console.error('Lỗi tải tin nhắn dự án:', err);
      } finally {
        setLoadingMessages(false);
      }
    },
    [token]
  );

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    if (selectedProjectId) {
      fetchMessages(selectedProjectId);
    }
  }, [selectedProjectId, fetchMessages]);

  const handleSendMessage = async (projectId, content) => {
    const trimmed = (content || '').trim();
    if (!trimmed) return false;

    setSendingMessage(true);
    setNotice?.({ text: '', type: '' });
    try {
      const { ok, data } = await clientService.sendProjectMessage(token, projectId, trimmed);
      if (!ok) {
        setNotice?.({ type: 'error', text: data.message || 'Gửi tin nhắn thất bại.' });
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
    projects,
    selectedProjectId,
    setSelectedProjectId,
    messages,
    loading,
    loadingMessages,
    sendingMessage,
    fetchProjects,
    fetchMessages,
    handleSendMessage,
  };
}