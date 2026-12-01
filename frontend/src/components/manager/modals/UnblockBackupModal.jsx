import { useState, useEffect } from 'react';
import { btnPrimarySm, btnOutlineSm } from '../managerConfig';

export default function UnblockBackupModal({
  open,
  task,
  members,
  submitting,
  onClose,
  onSubmit,
}) {
  const [backupMemberId, setBackupMemberId] = useState('');
  const [unlockToInProgress, setUnlockToInProgress] = useState(true);
  const [resolutionNote, setResolutionNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !task) return;
    setBackupMemberId(task.backup_member_id || '');
    setUnlockToInProgress(task.status === 'Bị chặn');
    setResolutionNote('');
    setError('');
  }, [open, task]);

  if (!open || !task) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!resolutionNote.trim()) {
      setError('Vui lòng nhập phương án tháo gỡ hoặc lý do điều động Backup.');
      return;
    }
    await onSubmit(task.id, {
      backup_member_id: backupMemberId || null,
      unlock_to_in_progress: unlockToInProgress,
      resolution_note: resolutionNote.trim(),
    });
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
        <h3 className="text-base font-extrabold text-[#10231b]">
          Tháo gỡ điểm nghẽn &amp; Điều động nhân sự Backup
        </h3>
        <p className="mt-0.5 text-xs text-[#6b7c74]">
          #TSK-{String(task.id).padStart(3, '0')} · <strong>{task.task_name}</strong> (Chính:{' '}
          {task.member_name || task.member_id})
        </p>

        {task.blocked_reason && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <strong>Giải trình bị chặn từ Member: </strong>
            {task.blocked_reason}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Điều động nhân sự dự phòng (Backup) hỗ trợ
            </label>
            <select
              value={backupMemberId}
              onChange={(e) => setBackupMemberId(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] bg-white px-3 py-2 text-xs outline-none focus:border-[#154734]"
            >
              <option value="">-- Không chỉ định Backup --</option>
              {members
                .filter((m) => m.id !== task.member_id)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.id}) · Đang mở {m.open_tasks} Task · KPI {m.kpi_score}
                  </option>
                ))}
            </select>
          </div>

          {task.status === 'Bị chặn' && (
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs font-semibold text-[#10231b]">
              <input
                type="checkbox"
                checked={unlockToInProgress}
                onChange={(e) => setUnlockToInProgress(e.target.checked)}
                className="h-4 w-4 accent-[#154734]"
              />
              Mở khóa Task và chuyển trạng thái về lại "Đang làm" ngay sau khi lưu
            </label>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Phương án tháo gỡ / Cảnh báo tiến độ (Lưu vết Audit) *
            </label>
            <textarea
              rows={3}
              placeholder="VD: Đã bổ sung tài khoản Sandbox VietQR từ Client và điều động thêm nhân sự Backup hỗ trợ hoàn tất đúng hạn..."
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={btnOutlineSm}>
              Hủy
            </button>
            <button type="submit" disabled={submitting} className={btnPrimarySm}>
              {submitting ? 'Đang xử lý...' : 'Xác nhận điều phối'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}