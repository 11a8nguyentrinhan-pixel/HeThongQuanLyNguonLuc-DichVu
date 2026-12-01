import { useState, useEffect } from 'react';
import { btnPrimarySm, btnOutlineSm } from '../managerConfig';

export default function CloseProjectModal({ open, project, submitting, onClose, onSubmit }) {
  const [lessonsLearned, setLessonsLearned] = useState('');
  const [confirmAccepted, setConfirmAccepted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !project) return;
    setLessonsLearned(
      '• Tổng kết tiến độ & chất lượng: Hoàn thành 100% hạng mục đạt chuẩn QA và bàn giao đúng phạm vi.\n• Bài học kinh nghiệm: Duy trì chốt Scope Baseline sớm và theo sát mốc phản hồi UAT.'
    );
    setConfirmAccepted(false);
    setError('');
  }, [open, project]);

  if (!open || !project) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!lessonsLearned.trim()) {
      setError('Vui lòng nhập nội dung tổng kết & bài học kinh nghiệm.');
      return;
    }
    if (!confirmAccepted) {
      setError('Vui lòng tích xác nhận hoàn tất nghiệm thu & công nợ trước khi đóng dự án.');
      return;
    }
    await onSubmit(project.id, {
      lessons_learned: lessonsLearned.trim(),
      confirm_accepted: true,
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d2b1f]/55 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h3 className="text-base font-extrabold text-[#10231b]">
          Tổng kết &amp; Đóng dự án #PRJ-{String(project.id).padStart(3, '0')}
        </h3>
        <p className="mt-0.5 text-xs text-[#6b7c74]">
          {project.project_name} · Hợp đồng: <strong>{project.contract_code}</strong>
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="mb-1 block font-bold text-[#1d332a]">
              Tổng kết dự án &amp; Bài học kinh nghiệm (lessons_learned) *
            </label>
            <textarea
              rows={4}
              value={lessonsLearned}
              onChange={(e) => setLessonsLearned(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
            <input
              type="checkbox"
              checked={confirmAccepted}
              onChange={(e) => setConfirmAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#154734]"
            />
            <span className="font-medium text-[#10231b]">
              Tôi xác nhận 100% hạng mục đã được Client nghiệm thu, toàn bộ tài liệu/mã nguồn đã lưu trữ đầy đủ và công nợ đã đối soát hoàn tất. Sau khi đóng, dự án và hợp đồng sẽ khóa chỉnh sửa.
            </span>
          </label>

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={btnOutlineSm}>
              Hủy
            </button>
            <button type="submit" disabled={submitting} className={btnPrimarySm}>
              {submitting ? 'Đang đóng dự án...' : 'Xác nhận Đóng dự án'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}