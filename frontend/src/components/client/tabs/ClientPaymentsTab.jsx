import {
  cardClass,
  btnPrimarySm,
  btnOutlineSm,
  formatCurrency,
  resolveAttachmentUrl,
  getAttachmentName,
  PAYMENT_STATUS_BADGE_MAP,
  getPaymentTurnLabel,
} from '../clientConfig';

export default function ClientPaymentsTab({
  contracts,
  payments,
  stats,
  loading,
  onOpenPay,
  onOpenReceipt,
  onRefresh,
  onGoToQuotes,
}) {
  return (
    <div className="space-y-5">
      {/* 3 thẻ tổng quan tài chính */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Tổng đã thanh toán</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#154734]">
            {formatCurrency(stats.totalPaid)}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Đã xác nhận hợp lệ trên hệ thống
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Công nợ còn lại theo lộ trình</div>
          <div className="mt-1.5 text-2xl font-extrabold text-amber-700">
            {formatCurrency(stats.totalRemaining)}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Còn {stats.pendingCount} đợt cần thanh toán / bổ sung
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Giao dịch đang đối soát</div>
          <div className="mt-1.5 text-2xl font-extrabold text-sky-700">
            {stats.reconcilingCount}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Không cần chuyển khoản lại khi đang chờ Admin kiểm tra sao kê
          </div>
        </div>
      </div>

      {/* Khuyến nghị chống chuyển khoản trùng */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-sky-900">
        <span>
          <strong>Lưu ý an toàn giao dịch:</strong> Nếu bạn đã chuyển khoản nhưng hệ thống chưa tự động cập nhật, vui lòng nhấn{' '}
          <strong>Gửi đối soát</strong> và đính kèm ảnh biên lai thay vì thanh toán lại để tránh bị trừ tiền trùng lặp.
        </span>
        <button type="button" onClick={onRefresh} className={btnOutlineSm}>
          Làm mới trạng thái
        </button>
      </div>

      {loading ? (
        <div className={`${cardClass} py-10 text-center text-xs text-[#6b7c74]`}>
          Đang tải danh sách hóa đơn &amp; lịch thanh toán...
        </div>
      ) : contracts.length === 0 ? (
        <div className={`${cardClass} space-y-3 py-10 text-center`}>
          <p className="text-sm font-bold text-[#10231b]">
            Chưa có hợp đồng đã ký nào phát sinh lịch thanh toán.
          </p>
          <p className="text-xs text-[#6b7c74]">
            Hãy vào mục Báo giá &amp; Hợp đồng để ký kết điện tử hợp đồng trước khi tiến hành thanh toán đặt cọc.
          </p>
          <button type="button" onClick={onGoToQuotes} className={btnPrimarySm}>
            Mở Báo giá &amp; Hợp đồng →
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {contracts.map((ct) => {
            const ctPayments = payments.filter((p) => p.contract_id === ct.id);
            const paidCount = ctPayments.filter((p) => p.status === 'Đã thanh toán').length;

            return (
              <div key={ct.id} className={`${cardClass} space-y-4`}>
                {/* Tiêu đề hợp đồng */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eef2ef] pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#154734]">
                        {ct.contract_code}
                      </span>
                      <span className="rounded-md bg-[#f1f4f2] px-2 py-0.5 text-[11px] font-semibold text-[#1d332a]">
                        Lộ trình: {paidCount}/{ct.payment_stages} đợt hoàn tất
                      </span>
                      {ct.project_name && (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Dự án: {ct.project_status}
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1 text-sm font-extrabold text-[#10231b]">
                      {ct.project_name || ct.request_title}
                    </h4>
                    <p className="mt-0.5 text-xs text-[#6b7c74]">
                      Manager phụ trách: <strong>{ct.manager_name || '—'}</strong> · Ký kết:{' '}
                      <strong>
                        {ct.signed_date ? new Date(ct.signed_date).toLocaleString('vi-VN') : '—'}
                      </strong>
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-[11px] text-[#6b7c74]">Tổng giá trị hợp đồng</div>
                    <div className="text-base font-extrabold text-[#154734]">
                      {formatCurrency(ct.total_value)}
                    </div>
                  </div>
                </div>

                {/* Danh sách từng đợt thanh toán */}
                <div className="space-y-3">
                  {ctPayments.map((p) => {
                    const badgeCls =
                      PAYMENT_STATUS_BADGE_MAP[p.status] ||
                      'bg-slate-50 text-slate-700 border-slate-200';
                    const proofUrl = resolveAttachmentUrl(p.proof_file_url);

                    return (
                      <div
                        key={p.id}
                        className="space-y-2.5 rounded-xl border border-[#e4e8e5] bg-[#fafbfa] p-4 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-extrabold text-[#154734]">
                                #PAY-{String(p.id).padStart(3, '0')}
                              </span>
                              <span className="font-extrabold text-[#10231b]">
                                {getPaymentTurnLabel(p.payment_turn)}
                              </span>
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeCls}`}
                              >
                                {p.status}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#6b7c74]">
                              <span>
                                Phương thức:{' '}
                                <strong className="text-[#10231b]">
                                  {p.payment_method || 'Chưa thanh toán'}
                                </strong>
                              </span>
                              {p.transaction_code && (
                                <span>
                                  Mã GD:{' '}
                                  <strong className="font-mono text-[#10231b]">
                                    {p.transaction_code}
                                  </strong>
                                </span>
                              )}
                              {p.paid_at && (
                                <span>
                                  Xác nhận lúc:{' '}
                                  <strong className="text-emerald-700">
                                    {new Date(p.paid_at).toLocaleString('vi-VN')}
                                  </strong>
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <div className="mr-2 text-right">
                              <div className="text-[10px] text-[#6b7c74]">Số tiền đợt này</div>
                              <div className="text-sm font-extrabold text-[#10231b]">
                                {formatCurrency(p.amount)}
                              </div>
                            </div>

                            {p.status === 'Đã thanh toán' ? (
                              <button
                                type="button"
                                onClick={() => onOpenReceipt(p)}
                                className={btnOutlineSm}
                              >
                                Xem biên nhận
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onOpenPay(p, 'manual_reconcile')}
                                  className={btnOutlineSm}
                                >
                                  {p.status === 'Chờ đối soát'
                                    ? 'Bổ sung chứng từ'
                                    : 'Gửi đối soát'}
                                </button>
                                {p.status !== 'Chờ đối soát' && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenPay(p, 'gateway')}
                                    className={btnPrimarySm}
                                  >
                                    Thanh toán ngay
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        {proofUrl && (
                          <div className="text-[11px] text-[#4a5d54]">
                            Chứng từ đã gửi:{' '}
                            <a
                              href={proofUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="font-bold text-[#154734] underline"
                            >
                              📎 {getAttachmentName(p.proof_file_url)} ↗
                            </a>
                          </div>
                        )}

                        {p.reconcile_note && p.status !== 'Đã thanh toán' && (
                          <div
                            className={`rounded-lg px-3 py-2 text-[11px] ${
                              p.status === 'Lỗi / Thiếu tiền'
                                ? 'border border-rose-200 bg-rose-50 text-rose-800'
                                : 'border border-sky-200 bg-sky-50 text-sky-900'
                            }`}
                          >
                            <strong>
                              {p.status === 'Lỗi / Thiếu tiền'
                                ? 'Thông báo lỗi đối soát từ Admin: '
                                : 'Ghi chú đối soát: '}
                            </strong>
                            {p.reconcile_note}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}