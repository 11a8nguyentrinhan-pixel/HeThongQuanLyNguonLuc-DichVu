import { useState, useEffect } from 'react';
import {
  btnPrimarySm,
  btnOutlineSm,
  formatCurrency,
  getPaymentTurnLabel,
} from '../clientConfig';

const METHODS = [
  'Chuyển khoản VietQR',
  'Cổng thanh toán VNPay',
  'Ví điện tử MoMo',
  'Chuyển khoản ngân hàng (Đối soát)',
];

export default function PaymentActionModal({
  open,
  payment,
  defaultMode,
  submitting,
  onClose,
  onSubmit,
}) {
  const [mode, setMode] = useState('gateway'); // 'gateway' | 'manual_reconcile'
  const [paymentMethod, setPaymentMethod] = useState('Chuyển khoản VietQR');
  const [transactionCode, setTransactionCode] = useState('');
  const [clientNote, setClientNote] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !payment) return;
    setMode(defaultMode || 'gateway');
    setPaymentMethod(
      defaultMode === 'manual_reconcile'
        ? 'Chuyển khoản ngân hàng (Đối soát)'
        : payment.payment_method || 'Chuyển khoản VietQR'
    );
    setTransactionCode(payment.transaction_code || '');
    setClientNote('');
    setProofFile(null);
    setError('');
  }, [open, payment, defaultMode]);

  if (!open || !payment) return null;

  const transferMemo = `TT ${payment.contract_code} DOT ${payment.payment_turn}`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'manual_reconcile' && !proofFile && !transactionCode.trim()) {
      setError('Vui lòng tải lên ảnh biên lai/sao kê chuyển khoản hoặc nhập Mã giao dịch để Admin đối soát.');
      return;
    }

    const fd = new FormData();
    fd.append('mode', mode);
    fd.append('payment_method', paymentMethod);
    if (transactionCode.trim()) fd.append('transaction_code', transactionCode.trim());
    if (clientNote.trim()) fd.append('client_note', clientNote.trim());
    if (proofFile) fd.append('proof_file', proofFile);

    await onSubmit(payment.id, fd);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d2b1f]/55 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-[#10231b]">
              {mode === 'gateway'
                ? 'Cổng thanh toán trực tuyến'
                : 'Gửi chứng từ hỗ trợ đối soát thanh toán'}
            </h3>
            <p className="mt-0.5 text-xs text-[#6b7c74]">
              {payment.contract_code} · {getPaymentTurnLabel(payment.payment_turn)}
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

        {/* Chuyển giữa Thanh toán trực tuyến & Gửi đối soát */}
        <div className="mb-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('gateway');
              setPaymentMethod('Chuyển khoản VietQR');
            }}
            className={`cursor-pointer rounded-xl border p-2.5 text-left text-xs transition ${
              mode === 'gateway'
                ? 'border-[#154734] bg-[#f4faf6] font-bold text-[#154734]'
                : 'border-[#dfe4e0] bg-white text-[#4a5d54]'
            }`}
          >
            <div>1. Thanh toán qua Cổng TT</div>
            <div className="mt-0.5 text-[10px] font-normal">
              Xác nhận tức thì &amp; kích hoạt dự án
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('manual_reconcile');
              setPaymentMethod('Chuyển khoản ngân hàng (Đối soát)');
            }}
            className={`cursor-pointer rounded-xl border p-2.5 text-left text-xs transition ${
              mode === 'manual_reconcile'
                ? 'border-[#154734] bg-[#f4faf6] font-bold text-[#154734]'
                : 'border-[#dfe4e0] bg-white text-[#4a5d54]'
            }`}
          >
            <div>2. Gửi chứng từ đối soát</div>
            <div className="mt-0.5 text-[10px] font-normal">
              Đã chuyển khoản, chờ Admin đối chiếu sao kê
            </div>
          </button>
        </div>

        {/* Thông tin chuyển khoản VietQR / Số tiền */}
        <div className="mb-4 rounded-xl border border-emerald-200 bg-[#f6faf7] p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#4a5d54]">Số tiền cần thanh toán:</span>
            <span className="text-base font-extrabold text-[#154734]">
              {formatCurrency(payment.amount)}
            </span>
          </div>
          <div className="mt-2 space-y-1 border-t border-emerald-200/70 pt-2 text-[11px] text-[#3a4d44]">
            <div>
              Ngân hàng thụ hưởng: <strong>Vietcombank (CN TP.HCM)</strong> · STK:{' '}
              <strong className="font-mono">0071001234567</strong>
            </div>
            <div>
              Chủ tài khoản: <strong>CONG TY TNHH NORI WORKSPACE</strong>
            </div>
            <div>
              Nội dung chuyển khoản:{' '}
              <strong className="rounded bg-white px-1.5 py-0.5 font-mono text-[#154734]">
                {transferMemo}
              </strong>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="mb-1 block font-bold text-[#1d332a]">Phương thức thanh toán *</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] bg-white px-3 py-2 text-xs outline-none focus:border-[#154734]"
            >
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#1d332a]">
              Mã giao dịch (Mã GD ngân hàng / cổng thanh toán){' '}
              {mode === 'manual_reconcile' ? '(Nên nhập)' : '(Bỏ trống để hệ thống tự cấp)'}
            </label>
            <input
              type="text"
              placeholder="VD: FT26335123456 hoặc VNPAY20261201..."
              value={transactionCode}
              onChange={(e) => setTransactionCode(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 font-mono text-xs outline-none focus:border-[#154734]"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#1d332a]">
              Ảnh biên lai / Sao kê chuyển khoản (PNG, JPG, PDF — tối đa 10MB){' '}
              {mode === 'manual_reconcile' ? '*' : '(Tùy chọn)'}
            </label>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.pdf"
              onChange={(e) => setProofFile(e.target.files?.[0] || null)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3 py-2 text-xs"
            />
          </div>

          {mode === 'manual_reconcile' && (
            <div>
              <label className="mb-1 block font-bold text-[#1d332a]">
                Ghi chú gửi Manager &amp; Admin đối soát
              </label>
              <textarea
                rows={2}
                placeholder="VD: Đã chuyển khoản lúc 16:20 qua Vietcombank, nhờ Admin kiểm tra sao kê giúp..."
                value={clientNote}
                onChange={(e) => setClientNote(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
              />
            </div>
          )}

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={btnOutlineSm}>
              Hủy
            </button>
            <button type="submit" disabled={submitting} className={btnPrimarySm}>
              {submitting
                ? 'Đang xử lý...'
                : mode === 'gateway'
                  ? 'Xác nhận thanh toán ngay'
                  : 'Gửi chứng từ chờ đối soát'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}