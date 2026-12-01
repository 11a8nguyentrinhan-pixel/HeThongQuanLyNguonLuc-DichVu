import { useState, useEffect, useMemo } from 'react';
import {
  btnPrimarySm,
  btnOutlineSm,
  formatCurrency,
  getPaymentTurnLabel,
  resolveAttachmentUrl,
} from '../clientConfig';

const FALLBACK_RECEIVER = {
  bank_id: 'VCB',
  bank_name: 'Vietcombank (CN TP.HCM)',
  account_no: '0071001234567',
  account_name: 'CONG TY TNHH NORI WORKSPACE',
  merchant_id: 'VNP_TMN_NORI01',
};

const METHOD_META = [
  {
    providerKey: 'vietqr',
    value: 'Chuyển khoản VietQR',
    shortLabel: 'VietQR 24/7',
    subLabel: 'Quét mọi App ngân hàng',
    badgeCls: 'bg-emerald-100 text-emerald-800',
    accentBorder: 'border-emerald-300 bg-[#f6faf7]',
    guide:
      'Mở ứng dụng Ngân hàng bất kỳ → chọn Quét QR → kiểm tra đúng số tiền & nội dung rồi xác nhận.',
  },
  {
    providerKey: 'vnpay',
    value: 'Cổng thanh toán VNPay',
    shortLabel: 'VNPAY-QR',
    subLabel: 'Cổng VNPay / Mobile Banking',
    badgeCls: 'bg-sky-100 text-sky-800',
    accentBorder: 'border-sky-300 bg-sky-50/60',
    guide:
      'Mở ứng dụng ngân hàng hỗ trợ VNPAY-QR → quét mã trong thời gian phiên giao dịch còn hiệu lực.',
  },
  {
    providerKey: 'momo',
    value: 'Ví điện tử MoMo',
    shortLabel: 'Ví MoMo',
    subLabel: 'Quét trực tiếp bằng App MoMo',
    badgeCls: 'bg-pink-100 text-pink-800',
    accentBorder: 'border-pink-300 bg-pink-50/50',
    guide:
      'Mở ứng dụng MoMo → chọn Quét mã → kiểm tra đúng số tiền & lời nhắn rồi bấm Chuyển tiền.',
  },
  {
    providerKey: 'manual_bank',
    value: 'Chuyển khoản ngân hàng (Đối soát)',
    shortLabel: 'CK Ngân hàng',
    subLabel: 'Chuyển khoản & gửi biên lai',
    badgeCls: 'bg-slate-200 text-slate-800',
    accentBorder: 'border-slate-300 bg-slate-50/80',
    guide:
      'Quét mã QR hoặc sao chép STK bên cạnh để chuyển khoản, sau đó đính kèm ảnh biên lai để Admin đối soát.',
  },
];

const formatCountdown = (sec) => {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
};

export default function PaymentActionModal({
  open,
  payment,
  defaultMode,
  gateways = [],
  submitting,
  onClose,
  onSubmit,
}) {
  const [mode, setMode] = useState('gateway');
  const [paymentMethod, setPaymentMethod] = useState('Chuyển khoản VietQR');
  const [transactionCode, setTransactionCode] = useState('');
  const [clientNote, setClientNote] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [error, setError] = useState('');
  const [copiedField, setCopiedField] = useState('');
  const [qrFallback, setQrFallback] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(900);

  // Ánh xạ cấu hình động Admin đã lưu
  const gatewayMap = useMemo(() => {
    const map = {};
    (gateways || []).forEach((g) => {
      map[g.provider_key] = g;
    });
    return map;
  }, [gateways]);

  // Chỉ hiện các cổng thanh toán Admin đang đặt 'Đang kết nối' + luôn giữ 'CK Ngân hàng' dự phòng
  const availableMethods = useMemo(() => {
    return METHOD_META.filter((m) => {
      if (m.providerKey === 'manual_bank') return true;
      const cfg = gatewayMap[m.providerKey];
      if (!cfg) return m.providerKey !== 'momo';
      return cfg.status === 'Đang kết nối';
    });
  }, [gatewayMap]);

  useEffect(() => {
    if (!open || !payment) return;
    const initialMode = defaultMode || 'gateway';
    setMode(initialMode);

    if (initialMode === 'manual_reconcile') {
      setPaymentMethod('Chuyển khoản ngân hàng (Đối soát)');
    } else {
      setPaymentMethod(availableMethods[0]?.value || 'Chuyển khoản ngân hàng (Đối soát)');
    }

    setTransactionCode(payment.transaction_code || '');
    setClientNote('');
    setProofFile(null);
    setError('');
    setCopiedField('');
    setQrFallback(false);
    setSecondsLeft(900);
  }, [open, payment, defaultMode, availableMethods]);

  useEffect(() => {
    if (!open) return undefined;
    setQrFallback(false);
    setSecondsLeft(900);
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [open, paymentMethod]);

  if (!open || !payment) return null;

  const amountInt = Math.round(Number(payment.amount || 0));
  const transferMemo = `TT ${payment.contract_code} DOT ${payment.payment_turn}`;
  const currentMethodMeta =
    availableMethods.find((m) => m.value === paymentMethod) ||
    availableMethods[0] ||
    METHOD_META[3];

  // Lấy cấu hình nhận tiền tương ứng của phương thức đang chọn từ dữ liệu Admin
  const activeGatewayCfg =
    currentMethodMeta.providerKey === 'manual_bank'
      ? gatewayMap.vietqr || gatewayMap.vnpay || FALLBACK_RECEIVER
      : gatewayMap[currentMethodMeta.providerKey] || FALLBACK_RECEIVER;

  const receiverBankId = activeGatewayCfg.bank_id || FALLBACK_RECEIVER.bank_id;
  const receiverBankName = activeGatewayCfg.bank_name || FALLBACK_RECEIVER.bank_name;
  const receiverAccountNo = activeGatewayCfg.account_no || FALLBACK_RECEIVER.account_no;
  const receiverAccountName = activeGatewayCfg.account_name || FALLBACK_RECEIVER.account_name;
  const receiverMerchantId = activeGatewayCfg.merchant_id || FALLBACK_RECEIVER.merchant_id;

  const isMomo = paymentMethod === 'Ví điện tử MoMo';
  const isVnpay = paymentMethod === 'Cổng thanh toán VNPay';

  // Sinh URL ảnh QR dựa trên cấu hình thực tế của Admin
  const getQrImageUrl = () => {
    // Nếu Admin có tải lên ảnh mã QR riêng cho cổng này thì hiển thị đúng ảnh đó
    const customAdminQr = resolveAttachmentUrl(activeGatewayCfg.qr_image_url);
    if (customAdminQr) return customAdminQr;
    if (isMomo) {
      const momoPayload = `2|99|${receiverAccountNo}|${receiverAccountName}||0|0|${amountInt}|${transferMemo}|transfer_myqr`;
      return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&color=a50064&data=${encodeURIComponent(
        momoPayload
      )}`;
    }

    if (isVnpay) {
      const vnpayPayload = `VNPAYQR|MERCHANT=${receiverMerchantId}|BANK=${receiverBankId}|ACC=${receiverAccountNo}|AMOUNT=${amountInt}|INFO=${transferMemo}`;
      return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&color=005baa&data=${encodeURIComponent(
        vnpayPayload
      )}`;
    }

    const vietQrUrl = `https://img.vietqr.io/image/${receiverBankId}-${receiverAccountNo}-qr_only.png?amount=${amountInt}&addInfo=${encodeURIComponent(
      transferMemo
    )}&accountName=${encodeURIComponent(receiverAccountName)}`;

    if (qrFallback) {
      const fallbackText = `BANK:${receiverBankId}|STK:${receiverAccountNo}|AMOUNT:${amountInt}|MEMO:${transferMemo}`;
      return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&color=154734&data=${encodeURIComponent(
        fallbackText
      )}`;
    }

    return vietQrUrl;
  };

  const qrImageUrl = getQrImageUrl();

  const handleCopy = async (fieldKey, text) => {
    try {
      await navigator.clipboard.writeText(String(text));
      setCopiedField(fieldKey);
      setTimeout(() => setCopiedField(''), 1800);
    } catch {
      setError('Trình duyệt không cho phép sao chép tự động, vui lòng bôi đen để sao chép.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'manual_reconcile' && !proofFile && !transactionCode.trim()) {
      setError(
        'Vui lòng tải lên ảnh biên lai/sao kê chuyển khoản hoặc nhập Mã giao dịch để Admin đối soát.'
      );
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
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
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

        <div className="mb-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('gateway');
              if (paymentMethod === 'Chuyển khoản ngân hàng (Đối soát)') {
                setPaymentMethod(availableMethods[0]?.value || 'Chuyển khoản ngân hàng (Đối soát)');
              }
            }}
            className={`cursor-pointer rounded-xl border p-2.5 text-left text-xs transition ${
              mode === 'gateway'
                ? 'border-[#154734] bg-[#f4faf6] font-bold text-[#154734]'
                : 'border-[#dfe4e0] bg-white text-[#4a5d54]'
            }`}
          >
            <div>1. Thanh toán qua Cổng TT</div>
            <div className="mt-0.5 text-[10px] font-normal">
              Quét mã QR, xác nhận tức thì &amp; kích hoạt dự án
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

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="mb-1.5 block font-bold text-[#1d332a]">
              Chọn phương thức thanh toán đang mở ({availableMethods.length}) *
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {availableMethods.map((m) => {
                const active = paymentMethod === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setPaymentMethod(m.value)}
                    className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-[#154734] bg-[#f4faf6] ring-1 ring-[#154734]'
                        : 'border-[#dfe4e0] bg-white hover:bg-[#f8faf8]'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-[#10231b]">{m.shortLabel}</div>
                    <div className="mt-0.5 text-[10px] leading-tight text-[#6b7c74]">
                      {m.subLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`rounded-2xl border p-4 ${currentMethodMeta.accentBorder}`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${currentMethodMeta.badgeCls}`}
                >
                  {paymentMethod}
                </span>
                {activeGatewayCfg.environment && (
                  <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold text-[#4a5d54]">
                    {activeGatewayCfg.environment}
                  </span>
                )}
              </div>
              <span className="font-mono text-[11px] font-bold text-[#4a5d54]">
                Hiệu lực mã QR:{' '}
                <strong className="text-rose-700">{formatCountdown(secondsLeft)}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
              <div className="flex flex-col items-center sm:col-span-5">
                <div className="rounded-xl border border-[#dfe4e0] bg-white p-2.5 shadow-2xs">
                  <img
                    src={qrImageUrl}
                    alt={`Mã QR ${paymentMethod}`}
                    onError={() => setQrFallback(true)}
                    className="h-44 w-44 object-contain"
                  />
                </div>
                <a
                  href={qrImageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 text-[11px] font-bold text-[#154734] underline"
                >
                  Mở / Tải ảnh mã QR ↗
                </a>
              </div>

              <div className="space-y-2 sm:col-span-7">
                <div className="flex items-center justify-between rounded-xl border border-[#e4e8e5] bg-white px-3 py-2">
                  <div>
                    <div className="text-[10px] text-[#6b7c74]">Số tiền cần chuyển</div>
                    <div className="text-base font-extrabold text-[#154734]">
                      {formatCurrency(payment.amount)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('amount', amountInt)}
                    className="cursor-pointer rounded-lg border border-[#cfd8d3] px-2.5 py-1 text-[11px] font-bold text-[#10231b] hover:bg-[#f5f7f6]"
                  >
                    {copiedField === 'amount' ? 'Đã chép ✓' : 'Sao chép'}
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[#e4e8e5] bg-white px-3 py-2">
                  <div>
                    <div className="text-[10px] text-[#6b7c74]">
                      {isMomo
                        ? 'Số ví MoMo nhận tiền'
                        : isVnpay
                          ? `Đơn vị thụ hưởng (${receiverMerchantId}) · ${receiverBankName}`
                          : receiverBankName}
                    </div>
                    <div className="font-mono text-xs font-extrabold text-[#10231b]">
                      {isMomo ? receiverAccountNo : `STK: ${receiverAccountNo}`}
                    </div>
                    <div className="text-[10px] text-[#4a5d54]">{receiverAccountName}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('acc', receiverAccountNo)}
                    className="cursor-pointer rounded-lg border border-[#cfd8d3] px-2.5 py-1 text-[11px] font-bold text-[#10231b] hover:bg-[#f5f7f6]"
                  >
                    {copiedField === 'acc' ? 'Đã chép ✓' : 'Sao chép'}
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[#e4e8e5] bg-white px-3 py-2">
                  <div>
                    <div className="text-[10px] text-[#6b7c74]">
                      Nội dung chuyển khoản (Bắt buộc đúng)
                    </div>
                    <div className="font-mono text-xs font-extrabold text-[#154734]">
                      {transferMemo}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('memo', transferMemo)}
                    className="cursor-pointer rounded-lg border border-[#cfd8d3] px-2.5 py-1 text-[11px] font-bold text-[#10231b] hover:bg-[#f5f7f6]"
                  >
                    {copiedField === 'memo' ? 'Đã chép ✓' : 'Sao chép'}
                  </button>
                </div>

                <p className="text-[11px] leading-relaxed text-[#4a5d54]">
                  💡 {currentMethodMeta.guide}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-[#1d332a]">
                Mã giao dịch ngân hàng / cổng TT{' '}
                {mode === 'manual_reconcile' ? '(Nên nhập)' : '(Tùy chọn)'}
              </label>
              <input
                type="text"
                placeholder="VD: FT26335123456 hoặc bỏ trống tự cấp"
                value={transactionCode}
                onChange={(e) => setTransactionCode(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 font-mono text-xs outline-none focus:border-[#154734]"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#1d332a]">
                Ảnh biên lai / Sao kê (PNG, JPG, PDF){' '}
                {mode === 'manual_reconcile' ? '*' : '(Tùy chọn)'}
              </label>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.pdf"
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                className="w-full rounded-xl border border-[#dfe4e0] px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          {mode === 'manual_reconcile' && (
            <div>
              <label className="mb-1 block font-bold text-[#1d332a]">
                Ghi chú gửi Manager &amp; Admin đối soát
              </label>
              <textarea
                rows={2}
                placeholder="VD: Đã quét mã chuyển khoản lúc 16:50, nhờ Admin kiểm tra sao kê giúp..."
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
                  ? 'Tôi đã chuyển khoản · Xác nhận ngay'
                  : 'Gửi chứng từ chờ đối soát'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}