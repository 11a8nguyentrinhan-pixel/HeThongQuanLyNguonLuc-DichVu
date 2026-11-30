import { useState, useEffect } from 'react';
import { btnOutlineSm } from '../memberConfig';

export default function ReportBlockModal({ open, task, submitting, onClose, onSubmit }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setReason(task?.blocked_reason || '');
      setError('');
    }
  }, [open, task]);

  if (!open || !task) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Vui lòng nhập rõ lý do thiếu thông tin, lỗi kỹ thuật hoặc nguy cơ trễ hạn.');
      return;
    }
    await onSubmit(task.id, reason.trim());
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
          Báo cáo điểm nghẽn / Thiếu thông tin (Bị chặn)
        </h3>
        <p className="mt-0.5 text-xs text-[#6b7c74]">
          Task: <strong>#TSK-{String(task.id).padStart(3, '0')} · {task.task_name}</strong>
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Giải trình chi tiết gửi Manager *
            </label>
            <textarea
              rows={4}
              placeholder="VD: Thiếu tài khoản Sandbox VietQR từ Client / đang bị kẹt phụ thuộc API đăng nhập chưa hoàn tất / rủi ro không kịp hạn..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2.5 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={btnOutlineSm}>
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {submitting ? 'Đang gửi...' : 'Chuyển Bị chặn & Báo Manager'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}