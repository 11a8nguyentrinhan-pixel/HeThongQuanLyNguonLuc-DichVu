import { useState, useEffect } from 'react';
import { btnPrimarySm, btnOutlineSm } from '../memberConfig';

export default function ManualTimesheetModal({
  open,
  tasks,
  defaultTaskId,
  hasActiveTimer,
  submitting,
  onClose,
  onStartTimer,
  onManualSubmit,
}) {
  const [mode, setMode] = useState('timer'); // timer | manual
  const [taskId, setTaskId] = useState('');
  const [durationHours, setDurationHours] = useState('1.5');
  const [workNote, setWorkNote] = useState('');
  const [error, setError] = useState('');

  const openTasks = tasks.filter((t) => !['Hoàn thành', 'Đã đóng'].includes(t.status));

  useEffect(() => {
    if (!open) return;
    setError('');
    setMode(hasActiveTimer ? 'manual' : 'timer');
    setTaskId(String(defaultTaskId || openTasks[0]?.id || ''));
    setDurationHours('1.5');
    setWorkNote('');
  }, [open, defaultTaskId, hasActiveTimer]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!taskId) {
      setError('Vui lòng chọn công việc (Task).');
      return;
    }

    if (mode === 'timer') {
      await onStartTimer(Number(taskId), workNote.trim());
    } else {
      const hours = Number(durationHours);
      if (!hours || hours <= 0 || hours > 24) {
        setError('Số giờ làm phải lớn hơn 0 và không vượt quá 24 giờ.');
        return;
      }
      if (!workNote.trim()) {
        setError('Vui lòng nhập ghi chú công việc đã thực hiện.');
        return;
      }
      await onManualSubmit({
        task_id: Number(taskId),
        duration_hours: hours,
        work_note: workNote.trim(),
      });
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d2b1f]/55 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h3 className="text-base font-extrabold text-[#10231b]">Ghi nhận giờ làm việc (Timesheet)</h3>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled={hasActiveTimer}
            onClick={() => setMode('timer')}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold disabled:opacity-40 ${
              mode === 'timer'
                ? 'bg-[#154734] text-white'
                : 'border border-[#dfe4e0] bg-white text-[#10231b]'
            }`}
          >
            Bật bộ đếm trực tiếp
          </button>
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold ${
              mode === 'manual'
                ? 'bg-[#154734] text-white'
                : 'border border-[#dfe4e0] bg-white text-[#10231b]'
            }`}
          >
            Nhập giờ thủ công
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">Chọn Task *</label>
            <select
              value={taskId}
              onChange={(e) => setTaskId(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] bg-white px-3 py-2 text-xs outline-none focus:border-[#154734]"
            >
              <option value="">-- Chọn công việc --</option>
              {openTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  #TSK-{String(t.id).padStart(3, '0')} · {t.task_name} ({t.status})
                </option>
              ))}
            </select>
          </div>

          {mode === 'manual' && (
            <div>
              <label className="mb-1 block text-xs font-bold text-[#1d332a]">
                Tổng số giờ làm (h) *
              </label>
              <input
                type="number"
                step="0.25"
                min="0.1"
                max="24"
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Ghi chú công việc {mode === 'manual' ? '*' : '(Tùy chọn)'}
            </label>
            <textarea
              rows={3}
              placeholder="VD: Thiết kế luồng thanh toán và kiểm thử API callback..."
              value={workNote}
              onChange={(e) => setWorkNote(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={btnOutlineSm}>
              Hủy
            </button>
            <button type="submit" disabled={submitting} className={btnPrimarySm}>
              {submitting
                ? 'Đang lưu...'
                : mode === 'timer'
                  ? 'Bắt đầu bấm giờ ngay'
                  : 'Lưu vào Timesheet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}