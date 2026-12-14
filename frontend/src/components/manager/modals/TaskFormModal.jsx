import { useState, useEffect } from 'react';
import { btnPrimarySm, btnOutlineSm, getLocalToday } from '../managerConfig';

export default function TaskFormModal({
  open,
  mode,
  project,
  task,
  members,
  submitting,
  onClose,
  onSubmit,
}) {
  const [taskName, setTaskName] = useState('');
  const [description, setDescription] = useState('');
  const [criteria, setCriteria] = useState('');
  const [priority, setPriority] = useState('Trung bình');
  const [dueDate, setDueDate] = useState('');
  const [memberId, setMemberId] = useState('');
  const [backupMemberId, setBackupMemberId] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [error, setError] = useState('');

  const today = getLocalToday();
  useEffect(() => {
    if (!open) return;
    setError('');
    setChangeReason('');

    if (mode === 'edit' && task) {
      setTaskName(task.task_name || '');
      setDescription(task.description || '');
      setCriteria(task.criteria || '');
      setPriority(task.priority || 'Trung bình');
      setDueDate(task.due_date || '');
      setMemberId(task.member_id || '');
      setBackupMemberId(task.backup_member_id || '');
    } else {
      const nextWeek = new Date();
      nextWeek.setDate(nextWeek.getDate() + 7);
      setTaskName('');
      setDescription('');
      setCriteria('');
      setPriority('Trung bình');
      setDueDate(nextWeek.toISOString().slice(0, 10));
      setMemberId(members[0]?.id || '');
      setBackupMemberId('');
    }
  }, [open, mode, task, members]);

  if (!open || !project) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!taskName.trim() || !description.trim() || !criteria.trim() || !dueDate || !memberId) {
      setError('Vui lòng nhập đầy đủ các trường bắt buộc (*) của Task.');
      return;
    }
    if (backupMemberId && backupMemberId === memberId) {
      setError('Nhân sự dự phòng (Backup) phải khác với nhân sự thực hiện chính.');
      return;
    }
    if (mode === 'edit' && !changeReason.trim()) {
      setError('Bắt buộc ghi rõ lý do thay đổi để lưu vết lịch sử kiểm toán (change_history).');
      return;
    }
    if(dueDate < today){
      setError('Không được chọn ngày trong quá khứ');
      return;
    }

    const payload = {
      project_id: project.id,
      member_id: memberId,
      backup_member_id: backupMemberId || null,
      task_name: taskName.trim(),
      description: description.trim(),
      criteria: criteria.trim(),
      priority,
      due_date: dueDate,
      ...(mode === 'edit' ? { change_reason: changeReason.trim() } : {}),
    };

    await onSubmit(payload, mode === 'edit' ? task.id : null);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d2b1f]/55 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-[#10231b]">
              {mode === 'edit'
                ? `Điều chỉnh Task #TSK-${String(task?.id).padStart(3, '0')}`
                : 'Phân rã & Giao Task mới cho Member'}
            </h3>
            <p className="mt-0.5 text-xs text-[#6b7c74]">
              Thuộc dự án: <strong>{project.project_name}</strong>
              {mode === 'create' && ' · Hệ thống sẽ tự động báo trước 24h cho Member'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-[#f1f4f2] text-xs font-bold"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Tên công việc (Task) *
            </label>
            <input
              type="text"
              placeholder="VD: Thiết kế giao diện trang chủ & giỏ hàng trên Figma"
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#1d332a]">
                Nhân sự thực hiện chính (Member) *
              </label>
              <select
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] bg-white px-3 py-2 text-xs outline-none focus:border-[#154734]"
              >
                <option value="">-- Chọn nhân sự --</option>
                {members.map((mb) => (
                  <option key={mb.id} value={mb.id}>
                    {mb.full_name} ({mb.id}) · Đang làm {mb.active_tasks} Task · KPI {mb.kpi_score}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#1d332a]">
                Nhân sự dự phòng (Backup — Tùy chọn)
              </label>
              <select
                value={backupMemberId}
                onChange={(e) => setBackupMemberId(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] bg-white px-3 py-2 text-xs outline-none focus:border-[#154734]"
              >
                <option value="">-- Không chỉ định Backup --</option>
                {members
                  .filter((mb) => mb.id !== memberId)
                  .map((mb) => (
                    <option key={mb.id} value={mb.id}>
                      {mb.full_name} ({mb.id}) · Đang làm {mb.active_tasks} Task
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#1d332a]">Mức độ ưu tiên *</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] bg-white px-3 py-2 text-xs outline-none focus:border-[#154734]"
              >
                <option value="Thấp">Thấp</option>
                <option value="Trung bình">Trung bình</option>
                <option value="Cao">Cao</option>
                <option value="Khẩn cấp">Khẩn cấp</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#1d332a]">
                Thời hạn hoàn thành (Deadline) *
              </label>
              
              <input
                type="date"
                min={today}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] px-3 py-2 text-xs outline-none focus:border-[#154734]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Mô tả chi tiết &amp; Liên kết tài liệu nguồn *
            </label>
            <textarea
              rows={3}
              placeholder="Mô tả nghiệp vụ cần làm, các Task phụ thuộc và link trỏ tới tài liệu nguồn dự án..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Tiêu chí hoàn thành &amp; Chuẩn đầu ra (Acceptance Criteria) *
            </label>
            <textarea
              rows={2}
              placeholder="VD: Responsive chuẩn trên mobile/desktop, vượt qua bộ testcase cơ bản, tải đầy đủ file Figma..."
              value={criteria}
              onChange={(e) => setCriteria(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          {mode === 'edit' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
              <label className="mb-1 block text-xs font-bold text-amber-900">
                Lý do thay đổi phân công / hạn chót (Bắt buộc ghi vết Audit) *
              </label>
              <textarea
                rows={2}
                placeholder="VD: Điều chuyển sang nhân sự khác do Member cũ bị quá tải / dời hạn 2 ngày theo yêu cầu bổ sung tài liệu..."
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
                className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#154734]"
              />
            </div>
          )}

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={btnOutlineSm}>
              Hủy
            </button>
            <button type="submit" disabled={submitting} className={btnPrimarySm}>
              {submitting
                ? 'Đang lưu...'
                : mode === 'edit'
                  ? 'Lưu thay đổi & Ghi Audit'
                  : 'Giao Task & Bật báo trước 24h'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}