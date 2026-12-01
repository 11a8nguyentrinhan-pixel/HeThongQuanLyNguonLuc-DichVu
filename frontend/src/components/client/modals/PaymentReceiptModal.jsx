import {
  btnOutlineSm,
  formatCurrency,
  resolveAttachmentUrl,
  getAttachmentName,
  getPaymentTurnLabel,
} from '../clientConfig';

export default function PaymentReceiptModal({ open, payment, onClose }) {
  if (!open || !payment) return null;

  const proofUrl = resolveAttachmentUrl(payment.proof_file_url);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d2b1f]/55 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
              BIÊN NHẬN ĐIỆN TỬ · ĐÃ THANH TOÁN
            </span>
            <h3 className="mt-1.5 text-base font-extrabold text-[#10231b]">
              Biên nhận #PAY-{String(payment.id).padStart(3, '0')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-[#f1f4f2] text-xs font-bold"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2.5 rounded-xl border border-[#e4e8e5] bg-[#fafbfa] p-4 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-[#6b7c74]">Hợp đồng:</span>
            <strong className="font-mono text-[#154734]">{payment.contract_code}</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#6b7c74]">Dự án / Yêu cầu:</span>
            <strong className="text-right text-[#10231b]">
              {payment.project_name || payment.request_title}
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#6b7c74]">Nội dung thanh toán:</span>
            <strong className="text-[#10231b]">{getPaymentTurnLabel(payment.payment_turn)}</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#6b7c74]">Phương thức:</span>
            <strong className="text-[#10231b]">{payment.payment_method || '—'}</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#6b7c74]">Mã giao dịch:</span>
            <strong className="font-mono text-[#10231b]">{payment.transaction_code || '—'}</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#6b7c74]">Thời gian xác nhận:</span>
            <strong className="text-[#10231b]">
              {payment.paid_at ? new Date(payment.paid_at).toLocaleString('vi-VN') : '—'}
            </strong>
          </div>
          {payment.reconciled_by_name && (
            <div className="flex justify-between gap-2">
              <span className="text-[#6b7c74]">Admin đối soát:</span>
              <strong className="text-[#10231b]">{payment.reconciled_by_name}</strong>
            </div>
          )}
          <div className="flex justify-between gap-2 border-t border-[#e4e8e5] pt-2.5">
            <span className="font-bold text-[#10231b]">Số tiền đã thanh toán:</span>
            <strong className="text-base font-extrabold text-[#154734]">
              {formatCurrency(payment.amount)}
            </strong>
          </div>
          {proofUrl && (
            <div className="pt-1">
              Chứng từ lưu trữ:{' '}
              <a
                href={proofUrl}
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#154734] underline"
              >
                📎 {getAttachmentName(payment.proof_file_url)} ↗
              </a>
            </div>
          )}
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={() => window.print()} className={btnOutlineSm}>
            In biên nhận
          </button>
          <button type="button" onClick={onClose} className={btnOutlineSm}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}