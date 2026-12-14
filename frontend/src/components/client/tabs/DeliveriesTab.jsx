import { useEffect, useState, useCallback } from 'react';
import { clientService } from '../../../services/clientService';

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, '') || 'http://localhost:5000';

const resolveUrl = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
};

const getFileName = (url) => {
  if (!url) return '';
  const parts = url.split('/');
  return parts[parts.length - 1] || url;
};

const formatCurrency = (val) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(val || 0));

const formatDateTime = (val) => {
  if (!val) return '—';
  return new Date(val).toLocaleString('vi-VN');
};

export default function DeliveriesTab({ token, onNavigateTab }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all | testing | accepted
  const [toast, setToast] = useState(null);

  // Modal Phản hồi (Báo lỗi / Tính năng mới)
  const [fbTarget, setFbTarget] = useState(null);
  const [fbType, setFbType] = useState('Báo lỗi / Điều chỉnh');
  const [fbContent, setFbContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Modal Nghiệm thu
  const [acceptTarget, setAcceptTarget] = useState(null);
  const [acceptNote, setAcceptNote] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
        const { ok, data } = await clientService.getDeliverables(token);
        if (!ok) {
        setToast({
            type: 'error',
            text: data?.message || 'Không thể tải danh sách sản phẩm bàn giao.',
        });
        return;
        }
        setItems(data.data || []);
    } catch (err) {
        setToast({
        type: 'error',
        text: err.message || 'Lỗi kết nối máy chủ.',
        });
    } finally {
        setLoading(false);
    }
    }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openFeedbackModal = (item, defaultType = 'Báo lỗi / Điều chỉnh') => {
    setFbTarget(item);
    setFbType(defaultType);
    setFbContent('');
  };

  const handleSendFeedback = async (e) => {
        e.preventDefault();
        if (!fbTarget || !fbContent.trim()) return;
        setSubmitting(true);
        try {
            const { ok, data } = await clientService.submitDeliveryFeedback(token, fbTarget.id, {
            feedback_type: fbType,
            content: fbContent.trim(),
            });
            if (!ok) {
            setToast({ type: 'error', text: data?.message || 'Gửi phản hồi thất bại.' });
            return;
            }
            setToast({ type: 'success', text: data.message });
            setFbTarget(null);
            await loadData();
        } catch (err) {
            setToast({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
        } finally {
            setSubmitting(false);
        }
    };

  const handleConfirmAccept = async (e) => {
        e.preventDefault();
        if (!acceptTarget) return;
        setSubmitting(true);
        try {
            const { ok, data } = await clientService.confirmDeliveryAcceptance(token, acceptTarget.id, {
            note: acceptNote.trim(),
            });
            if (!ok) {
            setToast({ type: 'error', text: data?.message || 'Xác nhận nghiệm thu thất bại.' });
            return;
            }
            setToast({ type: 'success', text: data.message });
            setAcceptTarget(null);
            setAcceptNote('');
            await loadData();
        } catch (err) {
            setToast({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
        } finally {
            setSubmitting(false);
        }
    };

  const filteredItems = items.filter((item) => {
    if (filter === 'testing') return !item.is_accepted;
    if (filter === 'accepted') return item.is_accepted;
    return true;
  });

  const testingCount = items.filter((i) => !i.is_accepted).length;
  const acceptedCount = items.filter((i) => i.is_accepted).length;
  const unlockedCount = items.filter((i) => i.can_download_source).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      

      {/* Thông báo */}
      {toast && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-semibold ${
            toast.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-3 cursor-pointer font-bold opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* 3 Thẻ thống kê nhanh */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#e4e8e5] bg-white p-4">
          <div className="text-xs font-semibold text-[#6b7c74]">Chờ bạn kiểm thử (UAT)</div>
          <div className="mt-2 text-2xl font-extrabold text-amber-600">{testingCount}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">Sản phẩm đã qua QA nội bộ</div>
        </div>
        <div className="rounded-2xl border border-[#e4e8e5] bg-white p-4">
          <div className="text-xs font-semibold text-[#6b7c74]">Đã xác nhận nghiệm thu</div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-700">{acceptedCount}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">Tổng {items.length} gói bàn giao</div>
        </div>
        <div className="rounded-2xl border border-[#e4e8e5] bg-white p-4">
          <div className="text-xs font-semibold text-[#6b7c74]">Hồ sơ sẵn sàng tải</div>
          <div className="mt-2 text-2xl font-extrabold text-[#154734]">{unlockedCount}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">Đã nghiệm thu &amp; hoàn tất công nợ</div>
        </div>
      </div>

      {/* Bộ lọc */}
      <div className="flex flex-wrap items-center justify-between gap-2 ">
        <div class="flex flex-wrap items-center gap-2">
            {[
          { key: 'all', label: `Tất cả (${items.length})` },
          { key: 'testing', label: `Chờ kiểm thử (${testingCount})` },
          { key: 'accepted', label: `Đã nghiệm thu (${acceptedCount})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition ${
              filter === tab.key
                ? 'bg-[#154734] text-white'
                : 'border border-[#dfe4e0] bg-white text-[#3a4d44] hover:bg-[#f1f4f2]'
            }`}
          >
            {tab.label}
          </button>
        ))}
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
        <button
          type="button"
          onClick={loadData}
          className="cursor-pointer rounded-xl bg-[#154734] px-4 py-2 text-xs font-bold text-white hover:bg-[#0d2b1f]"
        >
          Làm mới dữ liệu
        </button>
      </div>
      </div>
      

      {/* Danh sách sản phẩm bàn giao */}
      {loading ? (
        <div className="rounded-2xl border border-[#e4e8e5] bg-white p-8 text-center text-xs text-[#6b7c74]">
          Đang tải danh sách sản phẩm bàn giao...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-[#e4e8e5] bg-white p-8 text-center text-xs text-[#6b7c74]">
          Chưa có sản phẩm nào được Manager duyệt đạt QA trong mục này.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => {
            const overFreeLimit = item.revision_used >= item.max_free_revisions;
            const pay = item.payment_summary;

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[#e4e8e5] bg-white p-5 shadow-xs"
              >
                {/* Badge & Tiêu đề */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-extrabold text-[#154734]">
                        #DLV-{String(item.id).padStart(3, '0')}
                      </span>
                      <span className="text-[#94a39c]">•</span>
                      <span className="font-bold text-[#3a4d44]">
                        #TSK-{String(item.task_id).padStart(3, '0')}
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                        QA: {item.qa_status}
                      </span>
                      {item.is_accepted ? (
                        <span className="rounded-full bg-[#154734] px-2.5 py-0.5 font-bold text-white">
                          ✓ Bạn đã nghiệm thu
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-bold text-amber-700">
                          Chờ bạn kiểm thử (UAT)
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-bold ${
                          overFreeLimit
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-[#f1f4f2] text-[#3a4d44]'
                        }`}
                      >
                        Đã sửa miễn phí: {item.revision_used}/{item.max_free_revisions} lần
                      </span>
                    </div>

                    <h3 className="mt-2 text-base font-extrabold text-[#10231b]">
                      {item.task_name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#6b7c74]">
                      Dự án: <strong>{item.project_name}</strong> ({item.contract_code}) · Quản lý:{' '}
                      <strong>{item.manager_name || 'Manager'}</strong> · Nộp lúc:{' '}
                      {formatDateTime(item.submitted_at)}
                    </p>
                  </div>
                </div>

                {/* Khối nội dung đối chiếu & tệp bàn giao */}
                <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-[#f8faf8] p-4 text-xs md:grid-cols-2">
                  <div>
                    <div className="font-bold text-[#10231b]">
                      Tiêu chí nghiệm thu cam kết:
                    </div>
                    <p className="mt-1 whitespace-pre-line text-[#3a4d44]">
                      {item.task_criteria || 'Theo phạm vi đã chốt trong hợp đồng.'}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <div className="font-bold text-[#10231b]">
                        Tệp / Liên kết sản phẩm để kiểm thử:
                      </div>
                      {item.file_url ? (
                        <a
                          href={resolveUrl(item.file_url)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-block font-bold text-[#154734] underline"
                        >
                          📎 {getFileName(item.file_url)} ↗
                        </a>
                      ) : (
                        <span className="text-[#6b7c74]">Không có tệp đính kèm</span>
                      )}
                    </div>

                    {/* Khối Mã nguồn bàn giao cuối (phụ thuộc Nghiệm thu + Công nợ) */}
                    <div className="rounded-xl border border-[#e4e8e5] bg-white p-3">
                      <div className="font-bold text-[#10231b]">
                        Hồ sơ &amp; Mã nguồn bàn giao cuối cùng:
                      </div>
                      {item.can_download_source ? (
                        item.source_code_url ? (
                          <a
                            href={resolveUrl(item.source_code_url)}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-block break-all font-bold text-emerald-700 underline"
                          >
                            ⬇ Tải / Mở mã nguồn bàn giao ↗
                          </a>
                        ) : (
                          <p className="mt-1 text-[#6b7c74]">
                            Manager/Member đang cập nhật liên kết mã nguồn cuối.
                          </p>
                        )
                      ) : !item.is_accepted ? (
                        <p className="mt-1 text-[#6b7c74]">
                          🔒 Mở khóa sau khi bạn bấm <strong>Xác nhận nghiệm thu</strong> và tất toán đủ công nợ.
                        </p>
                      ) : (
                        <div className="mt-1 space-y-1.5">
                          <p className="font-semibold text-amber-700">
                            ⚠ Còn công nợ {formatCurrency(pay.remaining_amount)} (chưa tất toán hết{' '}
                            {pay.unpaid_turns} đợt). Vui lòng thanh toán đợt cuối để tải mã nguồn.
                          </p>
                          {onNavigateTab && (
                            <button
                              type="button"
                              onClick={() => onNavigateTab('payments')}
                              className="cursor-pointer rounded-lg bg-amber-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-amber-700"
                            >
                              Đi tới mục Thanh toán →
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Nhận xét QA của Manager */}
                {item.manager_comment && (
                  <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
                    <strong>Ghi chú bàn giao từ Manager:</strong> {item.manager_comment}
                  </div>
                )}

                {/* Các nút hành động cho Client */}
                {!item.is_accepted && (
                  <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openFeedbackModal(item, 'Báo lỗi / Điều chỉnh')}
                      className="cursor-pointer rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                    >
                      {overFreeLimit
                        ? 'Yêu cầu chỉnh sửa (Tính phí phụ lục)'
                        : `Báo lỗi / Yêu cầu sửa (${item.revision_used}/${item.max_free_revisions})`}
                    </button>

                    <button
                      type="button"
                      onClick={() => openFeedbackModal(item, 'Tính năng mới')}
                      className="cursor-pointer rounded-xl border border-[#dfe4e0] bg-white px-3.5 py-2 text-xs font-bold text-[#10231b] hover:bg-[#f1f4f2]"
                    >
                      + Yêu cầu tính năng phát sinh
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAcceptTarget(item);
                        setAcceptNote('');
                      }}
                      className="cursor-pointer rounded-xl bg-[#154734] px-4 py-2 text-xs font-bold text-white hover:bg-[#0d2b1f]"
                    >
                      ✓ Xác nhận nghiệm thu
                    </button>
                  </div>
                )}

                {/* Lịch sử phản hồi trên gói này */}
                {item.feedbacks.length > 0 && (
                  <div className="mt-4 border-t border-[#eef1ef] pt-3">
                    <div className="mb-2 text-[11px] font-bold tracking-wide text-[#6b7c74] uppercase">
                      Lịch sử phản hồi &amp; nghiệm thu ({item.feedbacks.length})
                    </div>
                    <div className="space-y-2">
                      {item.feedbacks.map((fb) => (
                        <div
                          key={fb.id}
                          className="rounded-xl border border-[#eef1ef] bg-[#fafbfa] px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#10231b]">{fb.feedback_type}</span>
                              {fb.feedback_type === 'Báo lỗi / Điều chỉnh' && (
                                <span className="rounded bg-[#e4e8e5] px-1.5 py-0.5 text-[10px] font-bold text-[#10231b]">
                                  Lần #{fb.revision_count}
                                </span>
                              )}
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                {fb.status}
                              </span>
                            </div>
                            <span className="text-[11px] text-[#6b7c74]">
                              {formatDateTime(fb.created_at)}
                            </span>
                          </div>
                          <p className="mt-1 whitespace-pre-line text-[#3a4d44]">{fb.content}</p>
                          {fb.sub_quote_id && (
                            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                              <span>
                                Đã liên kết <strong>Báo giá phụ lục v{fb.sub_quote_version}</strong> (
                                {formatCurrency(fb.sub_quote_amount)}) · Trạng thái:{' '}
                                <strong>{fb.sub_quote_status}</strong>
                              </span>
                              {onNavigateTab && (
                                <button
                                  type="button"
                                  onClick={() => onNavigateTab('quotes')}
                                  className="cursor-pointer font-bold text-[#154734] underline"
                                >
                                  Xem &amp; Duyệt phụ lục →
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL GỬI PHẢN HỒI / YÊU CẦU PHÁT SINH */}
      {fbTarget && (
        <div
          onClick={() => setFbTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d2b1f]/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-[#10231b]">
              Gửi phản hồi kiểm thử · #DLV-{String(fbTarget.id).padStart(3, '0')}
            </h3>
            <p className="mt-0.5 text-xs text-[#6b7c74]">{fbTarget.task_name}</p>

            <form onSubmit={handleSendFeedback} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="mb-1.5 block font-bold text-[#1d332a]">Phân loại phản hồi</label>
                <div className="grid grid-cols-2 gap-2">
                  {['Báo lỗi / Điều chỉnh', 'Tính năng mới'].map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setFbType(type)}
                      className={`cursor-pointer rounded-xl border p-2.5 text-left font-bold transition ${
                        fbType === type
                          ? 'border-[#154734] bg-emerald-50 text-[#154734]'
                          : 'border-[#dfe4e0] bg-white text-[#3a4d44]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {(fbType === 'Tính năng mới' ||
                fbTarget.revision_used >= fbTarget.max_free_revisions) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] font-medium text-amber-900">
                  ⚠ Yêu cầu này thuộc diện <strong>tính năng phát sinh</strong> hoặc đã vượt giới hạn{' '}
                  <strong>{fbTarget.max_free_revisions} lần chỉnh sửa miễn phí</strong>. Manager sẽ đánh giá tác động và gửi <strong>Báo giá phụ lục</strong> để bạn duyệt trước khi triển khai.
                </div>
              )}

              <div>
                <label className="mb-1 block font-bold text-[#1d332a]">
                  Nội dung chi tiết lỗi / yêu cầu cần điều chỉnh *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Mô tả rõ vị trí lỗi, kết quả mong muốn hoặc tính năng cần bổ sung..."
                  value={fbContent}
                  onChange={(e) => setFbContent(e.target.value)}
                  className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFbTarget(null)}
                  className="cursor-pointer rounded-lg border border-[#dfe4e0] px-4 py-2 font-bold text-[#3a4d44]"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="cursor-pointer rounded-lg bg-[#154734] px-4 py-2 font-bold text-white hover:bg-[#0d2b1f] disabled:opacity-50"
                >
                  {submitting ? 'Đang gửi...' : 'Gửi phản hồi cho Manager'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL XÁC NHẬN NGHIỆM THU */}
      {acceptTarget && (
        <div
          onClick={() => setAcceptTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d2b1f]/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-[#10231b]">
              Xác nhận nghiệm thu · #DLV-{String(acceptTarget.id).padStart(3, '0')}
            </h3>
            <p className="mt-1 text-xs text-[#6b7c74]">
              Bạn xác nhận sản phẩm <strong>{acceptTarget.task_name}</strong> đã đáp ứng đầy đủ tiêu chí cam kết?
            </p>

            <form onSubmit={handleConfirmAccept} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-[#1d332a]">
                  Nhận xét nghiệm thu (Tùy chọn)
                </label>
                <textarea
                  rows={3}
                  placeholder="Ví dụ: Sản phẩm chạy đúng yêu cầu, đồng ý nghiệm thu..."
                  value={acceptNote}
                  onChange={(e) => setAcceptNote(e.target.value)}
                  className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAcceptTarget(null)}
                  className="cursor-pointer rounded-lg border border-[#dfe4e0] px-4 py-2 font-bold text-[#3a4d44]"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="cursor-pointer rounded-lg bg-[#154734] px-4 py-2 font-bold text-white hover:bg-[#0d2b1f] disabled:opacity-50"
                >
                  {submitting ? 'Đang xử lý...' : 'Xác nhận nghiệm thu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}