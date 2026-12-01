import { useState, useEffect } from 'react';
import { btnPrimarySm, btnOutlineSm, resolveTemplateUrl } from '../adminConfig';

const BANK_OPTIONS = [
  { id: 'VCB', name: 'Vietcombank' },
  { id: 'MB', name: 'MB Bank (Quân Đội)' },
  { id: 'TCB', name: 'Techcombank' },
  { id: 'ACB', name: 'ACB (Á Châu)' },
  { id: 'BIDV', name: 'BIDV' },
  { id: 'ICB', name: 'VietinBank' },
  { id: 'TPB', name: 'TPBank' },
  { id: 'VPB', name: 'VPBank' },
];

export default function ApiConfigModal({ open, integration, submitting, onClose, onSubmit }) {
  const [providerName, setProviderName] = useState('');
  const [apiEndpoint, setApiEndpoint] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [merchantId, setMerchantId] = useState('');
  const [bankId, setBankId] = useState('VCB');
  const [bankName, setBankName] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [accountName, setAccountName] = useState('');
  const [qrFile, setQrFile] = useState(null);
  const [localQrPreview, setLocalQrPreview] = useState('');
  const [clearQrImage, setClearQrImage] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [environment, setEnvironment] = useState('Sandbox');
  const [status, setStatus] = useState('Đang kết nối');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !integration) return;
    setProviderName(integration.provider_name || '');
    setApiEndpoint(integration.api_endpoint || '');
    setWebhookUrl(integration.webhook_url || '');
    setMerchantId(integration.merchant_id || '');
    setBankId(integration.bank_id || (integration.provider_key === 'momo' ? 'MOMO' : 'VCB'));
    setBankName(integration.bank_name || '');
    setAccountNo(integration.account_no || '');
    setAccountName(integration.account_name || '');
    setQrFile(null);
    setLocalQrPreview('');
    setClearQrImage(false);
    setApiKey('');
    setEnvironment(integration.environment || 'Sandbox');
    setStatus(integration.status || 'Đang kết nối');
    setError('');
  }, [open, integration]);

  useEffect(() => {
    if (!qrFile) {
      setLocalQrPreview('');
      return undefined;
    }
    const objUrl = URL.createObjectURL(qrFile);
    setLocalQrPreview(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [qrFile]);

  if (!open || !integration) return null;

  const isPaymentGateway = integration.provider_key !== 'smtp';
  const isMomo = integration.provider_key === 'momo';
  const isVnpay = integration.provider_key === 'vnpay';

  const handleBankChange = (nextBankId) => {
    setBankId(nextBankId);
    const found = BANK_OPTIONS.find((b) => b.id === nextBankId);
    if (found) setBankName(found.name);
  };

  // Tính ảnh QR xem trước thời gian thực
  const getLiveQrPreview = () => {
    if (!isPaymentGateway) return null;
    if (localQrPreview) return localQrPreview;
    if (!clearQrImage && integration.qr_image_url) {
      const savedUrl = resolveTemplateUrl(integration.qr_image_url);
      if (savedUrl) return savedUrl;
    }

    const acc = accountNo.trim() || (isMomo ? '0909123456' : '0071001234567');
    const accName = accountName.trim().toUpperCase() || 'CONG TY TNHH NORI WORKSPACE';

    if (isMomo) {
      const momoPayload = `2|99|${acc}|${accName}||0|0|0|NORI WORKSPACE|transfer_myqr`;
      return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=6&color=a50064&data=${encodeURIComponent(
        momoPayload
      )}`;
    }
    if (isVnpay) {
      const vnpayPayload = `VNPAYQR|MERCHANT=${merchantId.trim() || 'VNP_TMN_NORI01'}|BANK=${bankId}|ACC=${acc}|INFO=NORI WORKSPACE`;
      return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=6&color=005baa&data=${encodeURIComponent(
        vnpayPayload
      )}`;
    }
    return `https://img.vietqr.io/image/${bankId}-${acc}-qr_only.png?accountName=${encodeURIComponent(
      accName
    )}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!apiEndpoint.trim() || !/^(https?|smtp):\/\/.+/i.test(apiEndpoint.trim())) {
      setError('API Endpoint phải bắt đầu bằng https://, http:// hoặc smtp://.');
      return;
    }
    if (webhookUrl.trim() && !/^https?:\/\/.+/i.test(webhookUrl.trim())) {
      setError('Webhook URL phải bắt đầu bằng https:// hoặc http://.');
      return;
    }
    if (isPaymentGateway && !accountNo.trim()) {
      setError(
        isMomo
          ? 'Vui lòng nhập Số điện thoại ví MoMo thụ hưởng.'
          : 'Vui lòng nhập Số tài khoản ngân hàng thụ hưởng.'
      );
      return;
    }

    const fd = new FormData();
    fd.append('provider_key', integration.provider_key);
    fd.append('provider_name', providerName.trim() || integration.provider_name);
    fd.append('category', integration.category || 'Cổng thanh toán');
    fd.append('api_endpoint', apiEndpoint.trim());
    fd.append('webhook_url', webhookUrl.trim());
    fd.append('merchant_id', merchantId.trim());
    fd.append('bank_id', isMomo ? 'MOMO' : bankId);
    fd.append('bank_name', isMomo ? 'Ví điện tử MoMo' : bankName.trim());
    fd.append('account_no', accountNo.trim());
    fd.append('account_name', accountName.trim().toUpperCase());
    fd.append('api_key', apiKey.trim());
    fd.append('api_key_masked', integration.api_key_masked || '');
    fd.append('existing_qr_image_url', integration.qr_image_url || '');
    fd.append('clear_qr_image', clearQrImage ? 'true' : 'false');
    fd.append('environment', environment);
    fd.append('status', status);
    if (qrFile) fd.append('qr_image', qrFile);

    await onSubmit(fd);
  };

  const liveQrUrl = getLiveQrPreview();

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
              Cấu hình Mã QR &amp; Tích hợp: {integration.provider_name}
            </h3>
            <p className="mt-0.5 text-xs text-[#6b7c74]">
              Thông tin tài khoản và mã QR sau khi lưu sẽ hiển thị trực tiếp trên cổng thanh toán của Client.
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

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
            <label className="mb-1 block font-bold text-[#1d332a]">
              Tên cổng thanh toán hiển thị *
            </label>
            <input
              type="text"
              placeholder="VD: Chuyển khoản BIDV (VietQR)"
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs font-bold outline-none focus:border-[#154734]"
            />
          </div>
          {isPaymentGateway && (
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-emerald-200 bg-[#f6faf7] p-4 sm:grid-cols-12">
              {/* Xem trước mã QR trực tiếp */}
              <div className="flex flex-col items-center justify-center sm:col-span-4">
                <div className="rounded-xl border border-[#dfe4e0] bg-white p-2 shadow-2xs">
                  {liveQrUrl && (
                    <img
                      src={liveQrUrl}
                      alt="Xem trước mã QR"
                      className="h-32 w-32 object-contain"
                    />
                  )}
                </div>
                <span className="mt-1.5 text-center text-[10px] font-bold text-[#154734]">
                  {localQrPreview || (!clearQrImage && integration.qr_image_url)
                    ? 'Đang dùng ảnh QR tải lên'
                    : 'Đang dùng mã QR động tự sinh'}
                </span>
              </div>

              {/* Form tài khoản thụ hưởng + tải ảnh QR */}
              <div className="space-y-2.5 sm:col-span-8">
                {!isMomo && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block font-bold text-[#1d332a]">Ngân hàng *</label>
                      <select
                        value={bankId}
                        onChange={(e) => handleBankChange(e.target.value)}
                        className="w-full rounded-xl border border-[#dfe4e0] bg-white px-2.5 py-2 text-xs outline-none focus:border-[#154734]"
                      >
                        {BANK_OPTIONS.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.id} — {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-bold text-[#1d332a]">Tên hiển thị</label>
                      <input
                        type="text"
                        placeholder="Vietcombank (CN TP.HCM)"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full rounded-xl border border-[#dfe4e0] bg-white px-2.5 py-2 text-xs outline-none focus:border-[#154734]"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block font-bold text-[#1d332a]">
                      {isMomo ? 'SĐT ví MoMo nhận tiền *' : 'Số tài khoản *'}
                    </label>
                    <input
                      type="text"
                      placeholder={isMomo ? '0909123456' : '0071001234567'}
                      value={accountNo}
                      onChange={(e) => setAccountNo(e.target.value)}
                      className="w-full rounded-xl border border-[#dfe4e0] bg-white px-2.5 py-2 font-mono text-xs outline-none focus:border-[#154734]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#1d332a]">
                      Chủ tài khoản *
                    </label>
                    <input
                      type="text"
                      placeholder="CONG TY TNHH NORI WORKSPACE"
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      className="w-full rounded-xl border border-[#dfe4e0] bg-white px-2.5 py-2 text-xs uppercase outline-none focus:border-[#154734]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-[#1d332a]">
                    Tải lên ảnh mã QR riêng (Tùy chọn — bỏ trống để tự sinh QR theo số tiền)
                  </label>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setQrFile(f);
                      if (f) setClearQrImage(false);
                    }}
                    className="w-full rounded-xl border border-[#dfe4e0] bg-white px-2.5 py-1.5 text-xs"
                  />
                  {!clearQrImage && (integration.qr_image_url || qrFile) && (
                    <button
                      type="button"
                      onClick={() => {
                        setQrFile(null);
                        setClearQrImage(true);
                      }}
                      className="mt-1 cursor-pointer text-[11px] font-bold text-rose-600 underline"
                    >
                      Gỡ ảnh QR tải lên (quay về mã QR động tự sinh)
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block font-bold text-[#1d332a]">API Endpoint *</label>
            <input
              type="text"
              value={apiEndpoint}
              onChange={(e) => setApiEndpoint(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 font-mono text-xs outline-none focus:border-[#154734]"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#1d332a]">Webhook Callback URL</label>
            <input
              type="text"
              placeholder="https://domain.vn/api/payments/webhook/..."
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 font-mono text-xs outline-none focus:border-[#154734]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-[#1d332a]">Merchant ID / Tài khoản</label>
              <input
                type="text"
                value={merchantId}
                onChange={(e) => setMerchantId(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 font-mono text-xs outline-none focus:border-[#154734]"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#1d332a]">
                API Key / Secret mới (Bỏ trống nếu giữ nguyên)
              </label>
              <input
                type="password"
                placeholder={integration.api_key_masked || 'Nhập API Secret mới...'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 font-mono text-xs outline-none focus:border-[#154734]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-[#1d332a]">Môi trường</label>
              <select
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] bg-white px-3 py-2 text-xs outline-none focus:border-[#154734]"
              >
                <option value="Sandbox">Sandbox (Kiểm thử)</option>
                <option value="Production">Production (Vận hành thật)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#1d332a]">
                Trạng thái kết nối (Bật / Ẩn phía Client)
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4e0] bg-white px-3 py-2 text-xs outline-none focus:border-[#154734]"
              >
                <option value="Đang kết nối">Đang kết nối (Hiện cho Client thanh toán)</option>
                <option value="Tạm ngưng">Tạm ngưng (Ẩn phía Client)</option>
                <option value="Chưa kích hoạt">Chưa kích hoạt (Ẩn phía Client)</option>
              </select>
            </div>
          </div>

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={btnOutlineSm}>
              Hủy
            </button>
            <button type="submit" disabled={submitting} className={btnPrimarySm}>
              {submitting ? 'Đang lưu...' : 'Lưu mã QR & Đồng bộ Client'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}