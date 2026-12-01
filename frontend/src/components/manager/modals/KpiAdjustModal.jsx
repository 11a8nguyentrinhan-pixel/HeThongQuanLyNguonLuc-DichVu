import { useState, useEffect } from 'react';
import { btnPrimarySm, btnOutlineSm } from '../managerConfig';

const QUICK_SCORES = [
  { label: '+10 (Xuất sắc / Rất sớm)', val: 10 },
  { label: '+5 (Hoàn thành trước hạn)', val: 5 },
  { label: '0 (Đúng hạn chuẩn)', val: 0 },
  { label: '-5 (Trễ hạn nhẹ)', val: -5 },
  { label: '-10 (Trễ hạn chủ quan nghiêm trọng)', val: -10 },
];

export default function KpiAdjustModal({ open, task, submitting, onClose, onSubmit }) {
  const [kpiValue, setKpiValue] = useState('0');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !task) return;
    setKpiValue(String(task.kpi_adjustment ?? 0));
    setReason('');
    setError('');
  }, [open, task]);

  if (!open || !task) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const num = Number(kpiValue);
    if (Number.isNaN(num) || num < -50 || num > 50) {
      setError('Điểm thưởng/trừ KPI phải từ -50 đến +50.');
      return;
    }
    if (!reason.trim()) {
      setError('Vui lòng nhập lý do thưởng hoặc trừ điểm KPI.');
      return;
    }
    await onSubmit(task.id, { kpi_adjustment: num, reason: reason.trim() });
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
          Đánh giá hiệu suất &amp; Thưởng / Trừ KPI
        </h3>
        <p className="mt-0.5 text-xs text-[#6b7c74]">
          Task: <strong>#TSK-{String(task.id).padStart(3, '0')} · {task.task_name}</strong>
          <br />
          Nhân sự: <strong>{task.member_name || task.member_id}</strong> (KPI tích lũy hiện tại:{' '}
          <strong>{task.member_kpi_score}</strong>)
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#1d332a]">
              Chọn nhanh mức đánh giá KPI
            </label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SCORES.map((q) => (
                <button
                  key={q.val}
                  type="button"
                  onClick={() => setKpiValue(String(q.val))}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
                    Number(kpiValue) === q.val
                      ? 'border-[#154734] bg-[#154734] text-white'
                      : 'border-[#dfe4e0] bg-[#f8faf8] text-[#10231b] hover:bg-[#eef2ef]'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Điểm điều chỉnh KPI cho Task này (từ -50 đến +50) *
            </label>
            <input
              type="number"
              step="1"
              min="-50"
              max="50"
              value={kpiValue}
              onChange={(e) => setKpiValue(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs font-bold outline-none focus:border-[#154734]"
            />
            <p className="mt-1 text-[11px] text-[#6b7c74]">
              Hệ thống tự động tính phần chênh lệch so với lần chấm trước (
              {task.kpi_adjustment ?? 0}) để cập nhật chính xác tổng KPI của Member.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Nhận xét &amp; Lý do đánh giá KPI *
            </label>
            <textarea
              rows={3}
              placeholder="VD: Hoàn thành trước hạn 2 ngày, đạt chuẩn chất lượng / Trễ hạn 1 ngày do lỗi chủ quan chưa báo sớm..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={btnOutlineSm}>
              Hủy
            </button>
            <button type="submit" disabled={submitting} className={btnPrimarySm}>
              {submitting ? 'Đang lưu...' : 'Xác nhận chấm KPI'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}