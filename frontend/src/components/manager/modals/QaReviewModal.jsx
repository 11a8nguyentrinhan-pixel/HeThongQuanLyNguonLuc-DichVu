import { useState, useEffect } from 'react';
import {
  btnPrimarySm,
  btnOutlineSm,
  resolveAttachmentUrl,
  getAttachmentName,
} from '../managerConfig';

export default function QaReviewModal({ open, deliverable, submitting, onClose, onSubmit }) {
  const [decision, setDecision] = useState('approve'); // 'approve' | 'reject'
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !deliverable) return;
    setDecision('approve');
    setComment('');
    setError('');
  }, [open, deliverable]);

  if (!open || !deliverable) return null;

  const fileHref = resolveAttachmentUrl(deliverable.file_url);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (decision === 'reject' && !comment.trim()) {
      setError('Bắt buộc nhập nhận xét chi tiết các điểm chưa đạt khi trả Task về cho Member.');
      return;
    }

    await onSubmit(deliverable.id, {
      decision,
      manager_comment: comment.trim(),
    });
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
              Kiểm duyệt QA nội bộ · #DLV-{String(deliverable.id).padStart(3, '0')}
            </h3>
            <p className="mt-0.5 text-xs text-[#6b7c74]">
              #TSK-{String(deliverable.task_id).padStart(3, '0')} · {deliverable.task_name} (Member:{' '}
              <strong>{deliverable.member_name || deliverable.member_id}</strong>)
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

        <div className="space-y-3 text-xs">
          <div className="rounded-xl bg-[#f8faf8] p-3.5">
            <div className="mb-1 font-bold text-[#10231b]">
              1. Đối chiếu tiêu chí hoàn thành (Acceptance Criteria):
            </div>
            <p className="whitespace-pre-line text-[#3a4d44]">{deliverable.task_criteria}</p>
          </div>

          <div className="rounded-xl border border-[#e4e8e5] p-3.5">
            <div className="mb-1 font-bold text-[#10231b]">
              2. Kiểm tra tệp / đường dẫn sản phẩm &amp; bảo mật:
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {fileHref ? (
                <a
                  href={fileHref}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-[#154734] underline"
                >
                  📎 {getAttachmentName(deliverable.file_url)} ↗
                </a>
              ) : (
                <span className="text-[#6b7c74]">Không có tệp</span>
              )}
              <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                {deliverable.security_checked
                  ? '✓ Member đã xác nhận Self-QA bảo mật'
                  : '⚠ Chưa tích Self-QA'}
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5 pt-1">
            <div>
              <label className="mb-1.5 block font-bold text-[#1d332a]">
                3. Kết quả thẩm định QA của Manager *
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setDecision('approve')}
                  className={`cursor-pointer rounded-xl border p-3 text-left transition ${
                    decision === 'approve'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                      : 'border-[#dfe4e0] bg-white text-[#10231b]'
                  }`}
                >
                  <div className="font-extrabold">✓ Duyệt Đạt QA nội bộ</div>
                  <div className="mt-0.5 text-[11px] opacity-80">
                    Chuyển Task Hoàn thành &amp; mở khóa Member bàn giao mã nguồn.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDecision('reject')}
                  className={`cursor-pointer rounded-xl border p-3 text-left transition ${
                    decision === 'reject'
                      ? 'border-rose-500 bg-rose-50 text-rose-900'
                      : 'border-[#dfe4e0] bg-white text-[#10231b]'
                  }`}
                >
                  <div className="font-extrabold">✕ Từ chối &amp; Trả lại sửa (Rework)</div>
                  <div className="mt-0.5 text-[11px] opacity-80">
                    Đưa Task về Đang làm kèm yêu cầu Member khắc phục và nộp lại.
                  </div>
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#1d332a]">
                Nhận xét QA gửi Member {decision === 'reject' ? '(Bắt buộc) *' : '(Tùy chọn)'}
              </label>
              <textarea
                rows={3}
                placeholder={
                  decision === 'reject'
                    ? 'Ghi rõ lỗi kỹ thuật, thiếu tiêu chí hoặc vấn đề quyền truy cập file cần Member sửa lại...'
                    : 'Ghi chú khen ngợi hoặc dặn dò bàn giao mã nguồn / tài liệu hướng dẫn...'
                }
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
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
                className={
                  decision === 'reject'
                    ? 'cursor-pointer rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50'
                    : btnPrimarySm
                }
              >
                {submitting
                  ? 'Đang lưu...'
                  : decision === 'approve'
                    ? 'Xác nhận Duyệt Đạt QA'
                    : 'Trả Task về Member sửa lại'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}