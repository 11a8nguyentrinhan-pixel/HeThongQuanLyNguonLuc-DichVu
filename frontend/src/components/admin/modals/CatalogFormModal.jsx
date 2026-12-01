import { useState, useEffect } from 'react';
import {
  btnPrimarySm,
  btnOutlineSm,
  getTemplateDisplayName,
} from '../adminConfig';

export default function CatalogFormModal({
  open,
  mode,
  catalog,
  submitting,
  onClose,
  onSubmit,
}) {
  const [serviceName, setServiceName] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('Đang hoạt động');
  const [templatePath, setTemplatePath] = useState('');
  const [templateFile, setTemplateFile] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setTemplateFile(null);

    if (mode === 'edit' && catalog) {
      setServiceName(catalog.service_name || '');
      setBasePrice(String(catalog.base_price ?? ''));
      setDescription(catalog.description || '');
      setStatus(
        catalog.status === 'Ẩn / Ngưng cung cấp' ? 'Ẩn / Ngưng cung cấp' : 'Đang hoạt động'
      );
      setTemplatePath(catalog.contract_template || '');
    } else {
      setServiceName('');
      setBasePrice('');
      setDescription(
        '• Phạm vi tiêu chuẩn (In-scope): ...\n• Sản phẩm bàn giao & Đầu vào bắt buộc: ...\n• Chính sách: Tối đa 3 đợt thanh toán và tối đa 3 lần chỉnh sửa miễn phí.'
      );
      setStatus('Đang hoạt động');
      setTemplatePath('');
    }
  }, [open, mode, catalog]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const priceNum = Number(basePrice);
    if (!serviceName.trim() || !description.trim()) {
      setError('Vui lòng nhập đầy đủ Tên gói dịch vụ và Mô tả phạm vi tiêu chuẩn.');
      return;
    }
    if (Number.isNaN(priceNum) || priceNum <= 0) {
      setError('Biểu phí chuẩn phải lớn hơn 0 VND.');
      return;
    }
    if (!templateFile && !templatePath.trim()) {
      setError('Vui lòng tải lên tệp mẫu hợp đồng (.docx / .pdf) hoặc nhập tên/đường dẫn mẫu.');
      return;
    }

    const fd = new FormData();
    fd.append('service_name', serviceName.trim());
    fd.append('base_price', String(priceNum));
    fd.append('description', description.trim());
    fd.append('status', status);
    if (templateFile) {
      fd.append('template_file', templateFile);
    } else if (templatePath.trim()) {
      fd.append('contract_template', templatePath.trim());
    }

    await onSubmit(fd, mode === 'edit' ? catalog.id : null);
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
                ? `Cập nhật gói dịch vụ #CAT-${String(catalog?.id).padStart(3, '0')}`
                : 'Thêm mới gói dịch vụ chuẩn & Mẫu hợp đồng'}
            </h3>
            <p className="mt-0.5 text-xs text-[#6b7c74]">
              Thay đổi biểu phí chỉ áp dụng cho đơn mới; mọi đơn đã đặt trước đó luôn bảo toàn giá gốc (snapshot_price).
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
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Tên gói dịch vụ *
            </label>
            <input
              type="text"
              placeholder="VD: Thiết kế Website Thương mại Điện tử"
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#1d332a]">
                Biểu phí chuẩn (VND) *
              </label>
              <input
                type="number"
                min="1000"
                step="1"
                placeholder="VD: 45000000"
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs font-bold outline-none focus:border-[#154734]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#1d332a]">
                Trạng thái cung cấp *
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] bg-white px-3 py-2 text-xs outline-none focus:border-[#154734]"
              >
                <option value="Đang hoạt động">Đang hoạt động (Hiện trên Client Portal)</option>
                <option value="Ẩn / Ngưng cung cấp">Ẩn / Ngưng cung cấp</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#1d332a]">
              Mô tả phạm vi tiêu chuẩn, đầu ra &amp; điều kiện đầu vào *
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#e4e8e5] bg-[#f8faf8] p-3.5">
            <label className="block text-xs font-bold text-[#1d332a]">
              Mẫu hợp đồng chuẩn đi kèm (.docx, .pdf — tối đa 10MB) *
            </label>
            {mode === 'edit' && templatePath && !templateFile && (
              <div className="text-[11px] text-[#4a5d54]">
                Mẫu hiện tại:{' '}
                <strong className="text-[#154734]">{getTemplateDisplayName(templatePath)}</strong>
              </div>
            )}
            <input
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={(e) => setTemplateFile(e.target.files?.[0] || null)}
              className="w-full rounded-lg border border-[#dfe4e0] bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              placeholder="Hoặc nhập tên / đường dẫn mẫu hợp đồng (VD: HD_TMDT_Chuan_v2.docx)"
              value={templatePath}
              onChange={(e) => setTemplatePath(e.target.value)}
              className="w-full rounded-lg border border-[#dfe4e0] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#154734]"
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
                : mode === 'edit'
                  ? 'Lưu cập nhật & Ghi Audit'
                  : 'Thêm gói dịch vụ ngay'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}