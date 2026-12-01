import { useState } from 'react';
import {
  cardClass,
  btnPrimarySm,
  btnOutlineSm,
  formatCurrency,
  resolveTemplateUrl,
  getTemplateDisplayName,
  ADMIN_PAYMENT_STATUS_BADGE,
  INTEGRATION_STATUS_BADGE,
  getPaymentTurnLabel,
} from '../adminConfig';

const PAYMENT_FILTERS = ['ALL', 'Chờ đối soát', 'Lỗi / Thiếu tiền', 'Chờ thanh toán', 'Đã thanh toán'];

const getGatewayPreviewQrUrl = (item) => {
  if (item.provider_key === 'smtp') return null;

  const customQr = resolveTemplateUrl(item.qr_image_url);
  if (customQr) return customQr;

  const acc = item.account_no || (item.provider_key === 'momo' ? '0909123456' : '0071001234567');
  const accName = item.account_name || 'CONG TY TNHH NORI WORKSPACE';
  const bankId = item.bank_id || 'VCB';

  if (item.provider_key === 'momo') {
    const momoPayload = `2|99|${acc}|${accName}||0|0|0|NORI WORKSPACE|transfer_myqr`;
    return `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=6&color=a50064&data=${encodeURIComponent(
      momoPayload
    )}`;
  }

  if (item.provider_key === 'vnpay') {
    const vnpayPayload = `VNPAYQR|MERCHANT=${item.merchant_id || 'VNP_TMN_NORI01'}|BANK=${bankId}|ACC=${acc}|INFO=NORI WORKSPACE`;
    return `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=6&color=005baa&data=${encodeURIComponent(
      vnpayPayload
    )}`;
  }

  return `https://img.vietqr.io/image/${bankId}-${acc}-qr_only.png?accountName=${encodeURIComponent(
    accName
  )}`;
};

export default function PaymentReconcileTab({
  payments,
  integrations,
  stats,
  statusFilter,
  setStatusFilter,
  searchTerm,
  setSearchTerm,
  loading,
  submitting,
  testingKey,
  onOpenReconcile,
  onOpenApiModal,
  onTestIntegration,
  onRefresh,
}) {
  const [subTab, setSubTab] = useState('reconcile'); // 'reconcile' | 'gateways'

  return (
    <div className="space-y-5">
      {/* 4 thẻ chỉ số tài chính & tích hợp */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Giao dịch cần đối soát / lỗi</div>
          <div className="mt-1.5 text-2xl font-extrabold text-sky-700">{stats.needAction}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Tổng cộng {stats.totalPayments} đợt giao dịch
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Tổng doanh thu đã đối soát</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#154734]">
            {formatCurrency(stats.paidAmount)}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">Đã ghi nhận sổ cái tài chính</div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Công nợ chưa tất toán</div>
          <div className="mt-1.5 text-2xl font-extrabold text-amber-700">
            {formatCurrency(stats.pendingAmount)}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">Theo lộ trình thanh toán các HĐ</div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Cổng API đang kết nối</div>
          <div className="mt-1.5 text-2xl font-extrabold text-emerald-700">
            {stats.activeGateways}/{stats.totalGateways}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">VietQR, VNPay, MoMo &amp; Email SMTP</div>
        </div>
      </div>

      {/* Thanh chuyển 2 phân mục */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('reconcile')}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'reconcile'
                ? 'bg-[#154734] text-white'
                : 'border border-[#dfe4e0] bg-white text-[#10231b] hover:bg-[#f5f7f6]'
            }`}
          >
            1. Đối soát thanh toán độc lập ({stats.totalPayments})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('gateways')}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'gateways'
                ? 'bg-[#154734] text-white'
                : 'border border-[#dfe4e0] bg-white text-[#10231b] hover:bg-[#f5f7f6]'
            }`}
          >
            2. Cấu hình Cổng thanh toán &amp; API ({integrations.length})
          </button>
        </div>

        <button type="button" onClick={onRefresh} className={btnOutlineSm}>
          Làm mới dữ liệu
        </button>
      </div>

      {loading ? (
        <div className={`${cardClass} py-10 text-center text-xs text-[#6b7c74]`}>
          Đang tải dữ liệu đối soát thanh toán &amp; kết nối cổng API...
        </div>
      ) : subTab === 'reconcile' ? (
        /* MỤC 1: ĐỐI SOÁT THANH TOÁN ĐỘC LẬP */
        <div className={cardClass}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-[#10231b]">
                Yêu cầu đối soát thanh toán độc lập (dbo.payments)
              </h3>
              <p className="mt-0.5 text-xs text-[#6b7c74]">
                Kiểm tra mã giao dịch, ảnh biên lai/sao kê ngân hàng trước khi xác nhận Đã thanh toán để kích hoạt dự án.
              </p>
            </div>
          </div>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {PAYMENT_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    statusFilter === st
                      ? 'bg-[#154734] text-white'
                      : 'border border-[#dfe4e0] bg-[#f8faf8] text-[#10231b] hover:bg-[#eef2ef]'
                  }`}
                >
                  {st === 'ALL' ? 'Tất cả' : st}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Tìm mã HĐ, mã GD, tên khách hàng..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734] sm:w-64"
            />
          </div>

          {payments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#cfd8d3] py-10 text-center text-xs text-[#6b7c74]">
              Chưa có giao dịch thanh toán nào khớp bộ lọc hiện tại.
            </div>
          ) : (
            <div className="divide-y divide-[#eef1ef]">
              {payments.map((p) => {
                const badgeCls =
                  ADMIN_PAYMENT_STATUS_BADGE[p.status] ||
                  'bg-slate-100 text-slate-600 border-slate-200';
                const proofUrl = resolveTemplateUrl(p.proof_file_url);
                const isPaid = p.status === 'Đã thanh toán';

                return (
                  <div key={p.id} className="space-y-2.5 py-4 first:pt-1 last:pb-1 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-extrabold text-[#154734]">
                            #PAY-{String(p.id).padStart(3, '0')} · {p.contract_code}
                          </span>
                          <span className="font-bold text-[#10231b]">
                            {getPaymentTurnLabel(p.payment_turn)}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeCls}`}
                          >
                            {p.status}
                          </span>
                        </div>

                        <div className="text-sm font-extrabold text-[#10231b]">
                          {formatCurrency(p.amount)}{' '}
                          <span className="text-xs font-normal text-[#6b7c74]">
                            — {p.project_name || 'Chờ khởi tạo dự án'}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#64746d]">
                          <span>
                            Khách hàng: <strong className="text-[#10231b]">{p.client_name}</strong>
                          </span>
                          <span>
                            Manager: <strong className="text-[#10231b]">{p.manager_name || '—'}</strong>
                          </span>
                          <span>
                            Phương thức:{' '}
                            <strong className="text-[#10231b]">
                              {p.payment_method || 'Chưa chọn'}
                            </strong>
                          </span>
                          {p.transaction_code && (
                            <span>
                              Mã GD:{' '}
                              <strong className="font-mono text-[#154734]">
                                {p.transaction_code}
                              </strong>
                            </span>
                          )}
                          {proofUrl && (
                            <span>
                              Chứng từ:{' '}
                              <a
                                href={proofUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="font-bold text-[#154734] underline"
                              >
                                📎 {getTemplateDisplayName(p.proof_file_url)} ↗
                              </a>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isPaid ? (
                          <div className="text-right text-[11px] text-emerald-700">
                            <div className="font-bold">✓ Đã đối soát</div>
                            <div>
                              {p.paid_at ? new Date(p.paid_at).toLocaleString('vi-VN') : ''}
                              {p.reconciled_by_name ? ` · ${p.reconciled_by_name}` : ''}
                            </div>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => onOpenReconcile(p, 'reject')}
                              className={btnOutlineSm}
                            >
                              Trả hồ sơ về Manager
                            </button>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => onOpenReconcile(p, 'approve')}
                              className={btnPrimarySm}
                            >
                              Xác nhận Đã thanh toán
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {p.reconcile_note && (
                      <div
                        className={`rounded-xl px-3 py-2 text-[11px] ${
                          p.status === 'Lỗi / Thiếu tiền'
                            ? 'border border-rose-200 bg-rose-50 text-rose-800'
                            : p.status === 'Chờ đối soát'
                              ? 'border border-sky-200 bg-sky-50 text-sky-900'
                              : 'border border-emerald-200 bg-emerald-50 text-emerald-900'
                        }`}
                      >
                        <strong>Ghi chú đối soát: </strong>
                        {p.reconcile_note}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* MỤC 2: CẤU HÌNH CỔNG THANH TOÁN & API BÊN THỨ 3 */
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-[#f6faf7] px-4 py-3 text-xs text-[#1d332a]">
            <strong>Bảo mật API Token:</strong> Mọi khóa bí mật sau khi lưu đều được che mã hóa một phần trên giao diện và ghi vết đầy đủ vào nhật ký kiểm toán <code>dbo.system_logs</code>.
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {integrations.map((item) => {
                const badgeCls =
                  INTEGRATION_STATUS_BADGE[item.status] ||
                  'bg-slate-100 text-slate-600 border-slate-200';
                const isTesting = testingKey === item.provider_key;
                const qrPreviewUrl = getGatewayPreviewQrUrl(item);
                const isPaymentGateway = item.provider_key !== 'smtp';

                return (
                  <div key={item.provider_key} className={`${cardClass} flex flex-col justify-between gap-4`}>
                    <div className="space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="rounded-md bg-[#f1f4f2] px-2 py-0.5 text-[10px] font-bold text-[#4a5d54]">
                            {item.category} · {item.environment}
                          </span>
                          <h4 className="mt-1.5 text-sm font-extrabold text-[#10231b]">
                            {item.provider_name}
                          </h4>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeCls}`}
                        >
                          {item.status}
                        </span>
                      </div>

                      {/* Khối Mã QR & Thông tin thụ hưởng (riêng cho các Cổng thanh toán) */}
                      {isPaymentGateway && qrPreviewUrl && (
                        <div className="flex items-center gap-3.5 rounded-xl border border-emerald-200 bg-[#f6faf7] p-3">
                          <div className="shrink-0 rounded-lg border border-[#dfe4e0] bg-white p-1.5">
                            <img
                              src={qrPreviewUrl}
                              alt={`QR ${item.provider_name}`}
                              className="h-20 w-20 object-contain"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1 text-[11px]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-extrabold text-[#154734]">
                                {item.qr_image_url ? 'Ảnh QR tải lên riêng' : 'Mã QR động tự sinh'}
                              </span>
                            </div>
                            <div className="text-[#10231b]">
                              <strong>
                                {item.provider_key === 'momo'
                                  ? 'Ví MoMo:'
                                  : `${item.bank_name || item.bank_id || 'Ngân hàng'}:`}
                              </strong>{' '}
                              <span className="font-mono font-bold">{item.account_no || 'Chưa nhập'}</span>
                            </div>
                            <div className="truncate text-[#4a5d54]">
                              Chủ TK: <strong>{item.account_name || '—'}</strong>
                            </div>
                            <a
                              href={qrPreviewUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-block font-bold text-[#154734] underline"
                            >
                              Phóng to mã QR ↗
                            </a>
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5 rounded-xl bg-[#f8faf8] p-3 text-[11px] text-[#3a4d44]">
                        <div className="break-all">
                          <span className="font-bold text-[#10231b]">API Endpoint: </span>
                          <span className="font-mono">{item.api_endpoint}</span>
                        </div>
                        {item.webhook_url && (
                          <div className="break-all">
                            <span className="font-bold text-[#10231b]">Webhook Callback: </span>
                            <span className="font-mono">{item.webhook_url}</span>
                          </div>
                        )}
                        <div>
                          <span className="font-bold text-[#10231b]">Merchant / Tài khoản: </span>
                          <span className="font-mono">{item.merchant_id || '—'}</span>
                        </div>
                        <div>
                          <span className="font-bold text-[#10231b]">API Secret / Token: </span>
                          <span className="font-mono">{item.api_key_masked || 'Chưa cấu hình'}</span>
                        </div>
                      </div>

                      {item.updated_at && (
                        <div className="text-[10px] text-[#7a8b83]">
                          Cập nhật lần cuối: {new Date(item.updated_at).toLocaleString('vi-VN')}
                          {item.updated_by_name ? ` bởi ${item.updated_by_name}` : ''}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap justify-end gap-2 border-t border-[#eef2ef] pt-3">
                      <button
                        type="button"
                        disabled={isTesting}
                        onClick={() => onTestIntegration(item)}
                        className={btnOutlineSm}
                      >
                        {isTesting ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenApiModal(item)}
                        className={btnPrimarySm}
                      >
                        Cấu hình QR &amp; API
                      </button>
                    </div>
                  </div>
                );
          
            })}
          </div>
        </div>
      )}
    </div>
  );
}