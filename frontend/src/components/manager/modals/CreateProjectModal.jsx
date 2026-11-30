import { useState, useEffect } from 'react';
import { btnPrimarySm, btnOutlineSm } from '../managerConfig';

const todayStr = () => new Date().toISOString().slice(0, 10);

export default function CreateProjectModal({
  open,
  mode,
  contract,
  project,
  submitting,
  onClose,
  onSubmit,
}) {
  const [projectName, setProjectName] = useState('');
  const [objectives, setObjectives] = useState('');
  const [riskAssessment, setRiskAssessment] = useState('');
  const [startDate, setStartDate] = useState(todayStr());
  const [endDate, setEndDate] = useState('');
  const [milestones, setMilestones] = useState([{ name: '', due_date: '', deliverable: '' }]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');

    if (mode === 'edit' && project) {
      setProjectName(project.project_name || '');
      setObjectives(project.objectives || '');
      setRiskAssessment(project.risk_assessment || '');
      setStartDate(project.start_date || todayStr());
      setEndDate(project.end_date || '');
      setMilestones(
        project.milestones?.length
          ? project.milestones.map((m) => ({ ...m }))
          : [{ name: '', due_date: '', deliverable: '' }]
      );
    } else if (contract) {
      setProjectName(`Dự án: ${contract.request_title}`);
      setObjectives(contract.scope_description || '');
      setRiskAssessment(
        '• Đầu vào Client cần cung cấp: Tài khoản hosting, bộ nhận diện thương hiệu và nội dung mẫu.\n• Rủi ro tiến độ: Theo dõi sát hạn phản hồi UAT của Client (tối đa 3 lần sửa miễn phí).'
      );
      setStartDate(todayStr());
      setEndDate('');
      setMilestones([
        {
          name: 'Cột mốc 1: Thiết kế giao diện & Kiến trúc hệ thống',
          due_date: '',
          deliverable: 'Bản thiết kế Figma & Đặc tả kỹ thuật',
        },
        {
          name: 'Cột mốc 2: Lập trình & Chạy thử UAT',
          due_date: '',
          deliverable: 'Bản dựng Staging cho Client kiểm thử',
        },
        {
          name: 'Cột mốc 3: Nghiệm thu & Bàn giao chính thức',
          due_date: '',
          deliverable: 'Mã nguồn, tài liệu vận hành & Go-live',
        },
      ]);
    }
  }, [open, mode, contract, project]);

  if (!open) return null;

  const updateMilestone = (idx, field, val) =>
    setMilestones((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m)));

  const addMilestone = () =>
    setMilestones((prev) => [...prev, { name: '', due_date: '', deliverable: '' }]);

  const removeMilestone = (idx) => {
    if (milestones.length <= 1) return;
    setMilestones((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!projectName.trim() || !objectives.trim() || !startDate) {
      setError('Vui lòng nhập Tên dự án, Mục tiêu triển khai và Ngày bắt đầu.');
      return;
    }
    if (milestones.every((m) => !m.name.trim())) {
      setError('Vui lòng nhập ít nhất 1 cột mốc (Milestone).');
      return;
    }

    const payload = {
      ...(mode === 'create' ? { contract_id: contract.id } : {}),
      project_name: projectName.trim(),
      objectives: objectives.trim(),
      risk_assessment: riskAssessment.trim(),
      start_date: startDate,
      end_date: endDate || null,
      milestones,
    };

    await onSubmit(payload, mode === 'edit' ? project.id : null);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d2b1f]/55 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-[#10231b]">
              {mode === 'edit'
                ? `Cập nhật Dự án #PRJ-${String(project?.id).padStart(3, '0')}`
                : `Khởi tạo Không gian Dự án từ hợp đồng ${contract?.contract_code}`}
            </h3>
            <p className="mt-0.5 text-xs text-[#6b7c74]">
              Thiết lập mục tiêu, các mốc bàn giao (Milestones) và đánh giá rủi ro triển khai.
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">Tên dự án *</label>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#1d332a]">
                Ngày bắt đầu (Kích hoạt) *
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] px-3 py-2 text-xs outline-none focus:border-[#154734]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#1d332a]">
                Ngày dự kiến bàn giao cuối
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] px-3 py-2 text-xs outline-none focus:border-[#154734]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Mục tiêu &amp; Phạm vi triển khai *
            </label>
            <textarea
              rows={3}
              value={objectives}
              onChange={(e) => setObjectives(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Đánh giá rủi ro &amp; Danh mục đầu vào Client cần cung cấp
            </label>
            <textarea
              rows={2}
              value={riskAssessment}
              onChange={(e) => setRiskAssessment(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          {/* Danh sách cột mốc Milestones */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-bold text-[#1d332a]">
                Các cột mốc tiến độ (Milestones) *
              </label>
              <button
                type="button"
                onClick={addMilestone}
                className="cursor-pointer text-xs font-bold text-[#154734] underline"
              >
                + Thêm cột mốc
              </button>
            </div>
            <div className="space-y-2">
              {milestones.map((m, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-[#e4e8e5] bg-[#fafbfa] p-2.5 sm:grid-cols-12"
                >
                  <input
                    type="text"
                    placeholder="Tên cột mốc"
                    value={m.name}
                    onChange={(e) => updateMilestone(idx, 'name', e.target.value)}
                    className="rounded-lg border border-[#dfe4e0] bg-white px-2.5 py-1.5 text-xs sm:col-span-5"
                  />
                  <input
                    type="date"
                    value={m.due_date || ''}
                    onChange={(e) => updateMilestone(idx, 'due_date', e.target.value)}
                    className="rounded-lg border border-[#dfe4e0] bg-white px-2 py-1.5 text-xs sm:col-span-3"
                  />
                  <input
                    type="text"
                    placeholder="Sản phẩm đầu ra"
                    value={m.deliverable || ''}
                    onChange={(e) => updateMilestone(idx, 'deliverable', e.target.value)}
                    className="rounded-lg border border-[#dfe4e0] bg-white px-2.5 py-1.5 text-xs sm:col-span-3"
                  />
                  <button
                    type="button"
                    disabled={milestones.length <= 1}
                    onClick={() => removeMilestone(idx)}
                    className="cursor-pointer rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-xs font-bold text-rose-600 disabled:opacity-40 sm:col-span-1"
                  >
                    Xóa
                  </button>
                </div>
              ))}
            </div>
          </div>

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={btnOutlineSm}>
              Hủy
            </button>
            <button type="submit" disabled={submitting} className={btnPrimarySm}>
              {submitting
                ? 'Đang lưu...'
                : mode === 'edit'
                  ? 'Lưu cập nhật dự án'
                  : 'Khởi tạo Dự án ngay'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}