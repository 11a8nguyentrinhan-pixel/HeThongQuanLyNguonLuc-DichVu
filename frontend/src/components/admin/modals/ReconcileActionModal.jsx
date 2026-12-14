import { useState, useEffect } from 'react';
import {
  btnPrimarySm,
  btnOutlineSm,
  formatCurrency,
  resolveTemplateUrl,
  getTemplateDisplayName,
  getPaymentTurnLabel,
} from '../adminConfig';

export default function ReconcileActionModal({
  open,
  payment,
  decision,
  submitting,
  onClose,
  onSubmit,
}) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !payment) return;
    setError('');
    setNote(
      decision === 'approve'
        ? `Đã kiểm tra sao kê ngân hàng khớp ${formatCurrency(payment.amount)} (Mã GD: ${payment.transaction_code || 'Xác nhận thủ công'}).`
        : ''
    );
  }, [open, payment, decision]);

  if (!open || !payment) return null;

  const isApprove = decision === 'approve';
  const proofUrl = resolveTemplateUrl(payment.proof_file_url);
  const hasProof = Boolean(proofUrl);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isApprove && !note.trim()) {
      setError('Vui lòng nhập rõ lý do sai lệch / thiếu tiền để Manager và Client bổ sung chứng từ.');
      return;
    }
    const res = await onSubmit(payment.id, {
      decision,
      reconcile_note: note.trim(),
    });
    if (res && res.ok === false) {
      setError(res.message || 'Xác nhận đối soát không thành công.');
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
        <h3 className="text-base font-extrabold text-[#10231b]">
          {isApprove
            ? `Xác nhận Đã thanh toán #PAY-${String(payment.id).padStart(3, '0')}`
            : `Trả hồ sơ đối soát về Manager #PAY-${String(payment.id).padStart(3, '0')}`}
        </h3>
        <p className="mt-0.5 text-xs text-[#6b7c74]">
          {payment.contract_code} · {getPaymentTurnLabel(payment.payment_turn)} ·{' '}
          <strong className="text-[#154734]">{formatCurrency(payment.amount)}</strong>
        </p>

        <div className="mt-3 space-y-1 rounded-xl bg-[#f8faf8] p-3 text-xs text-[#3a4d44]">
          <div>
            Khách hàng: <strong>{payment.client_name}</strong> · Mã GD:{' '}
            <strong className="font-mono">{payment.transaction_code || 'Chưa nhập'}</strong>
          </div>
          {hasProof ? (
            <div className="flex items-center justify-between gap-2 pt-1">
              <span>
                Chứng từ đính kèm:{' '}
                <a
                  href={proofUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-[#154734] underline"
                >
                  📎 {getTemplateDisplayName(payment.proof_file_url)} ↗
                </a>
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                ✓ Đã có chứng từ
              </span>
            </div>
          ) : (
            <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
              ⚠ Giao dịch chưa có ảnh biên lai / chứng từ chuyển khoản. Không thể xác nhận Đã thanh toán — hãy chọn "Báo lỗi &amp; Trả hồ sơ" để yêu cầu Client bổ sung.
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-bold text-[#1d332a]">
              {isApprove
                ? 'Ghi chú xác nhận đối soát (Lưu sổ cái & Audit Log)'
                : 'Lý do lỗi / thiếu tiền gửi Manager & Client *'}
            </label>
            <textarea
              rows={3}
              placeholder={
                isApprove
                  ? 'Nhập ghi chú đối chiếu sao kê...'
                  : 'VD: Sao kê chưa ghi nhận khoản tiền này / Chuyển thiếu 2.000.000 đ / Biên lai bị mờ không thấy mã giao dịch...'
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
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
              disabled={submitting || (isApprove && !hasProof)}
              className={
                isApprove
                  ? btnPrimarySm
                  : 'cursor-pointer rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50'
              }
            >
              {submitting
                ? 'Đang xử lý...'
                : isApprove
                  ? 'Xác nhận đủ chứng từ · Đã thanh toán'
                  : 'Báo lỗi & Trả hồ sơ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}