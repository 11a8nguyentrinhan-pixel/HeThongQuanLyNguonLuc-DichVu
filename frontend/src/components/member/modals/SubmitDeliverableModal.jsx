import { useState, useEffect } from 'react';
import { btnPrimarySm, btnOutlineSm } from '../memberConfig';

export default function SubmitDeliverableModal({ open, task, submitting, onClose, onSubmit }) {
  const [file, setFile] = useState(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [securityChecked, setSecurityChecked] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setFile(null);
      setLinkUrl('');
      setSecurityChecked(false);
      setError('');
    }
  }, [open, task]);

  if (!open || !task) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!file && !linkUrl.trim()) {
      setError('Vui lòng tải lên tệp kết quả hoặc nhập đường dẫn sản phẩm bàn giao.');
      return;
    }
    if (!securityChecked) {
      setError('Bắt buộc tích xác nhận đã tự kiểm tra tiêu chí & bảo mật (Self-QA).');
      return;
    }

    const fd = new FormData();
    if (file) fd.append('deliverable_file', file);
    if (linkUrl.trim()) fd.append('file_url', linkUrl.trim());
    fd.append('security_checked', 'true');

    await onSubmit(task.id, fd);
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
          Tự kiểm tra (Self-QA) &amp; Nộp kết quả bàn giao
        </h3>
        <p className="mt-0.5 text-xs text-[#6b7c74]">
          #TSK-{String(task.id).padStart(3, '0')} · {task.task_name}
        </p>

        <div className="mt-3 rounded-xl bg-[#f8faf8] p-3 text-xs">
          <div className="font-bold text-[#10231b]">Đối chiếu tiêu chí hoàn thành gốc:</div>
          <p className="mt-0.5 whitespace-pre-line text-[#3a4d44]">{task.criteria}</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Tải lên tệp sản phẩm (PDF, Word, Excel, Ảnh, ZIP — tối đa 20MB)
            </label>
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Hoặc dán đường dẫn sản phẩm (Figma, Staging, PR GitHub, Drive...)
            </label>
            <input
              type="url"
              placeholder="https://..."
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
            <input
              type="checkbox"
              checked={securityChecked}
              onChange={(e) => setSecurityChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#154734]"
            />
            <span className="font-medium text-[#10231b]">
              Tôi xác nhận đã tự kiểm tra đầy đủ tiêu chí nghiệm thu, kiểm tra quyền truy cập File/Link hoạt động bình thường và đảm bảo tuân thủ bảo mật dữ liệu (Self-QA).
            </span>
          </label>

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={btnOutlineSm}>
              Hủy
            </button>
            <button type="submit" disabled={submitting} className={btnPrimarySm}>
              {submitting ? 'Đang tải nộp...' : 'Nộp kết quả & Chuyển Chờ duyệt QA'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}