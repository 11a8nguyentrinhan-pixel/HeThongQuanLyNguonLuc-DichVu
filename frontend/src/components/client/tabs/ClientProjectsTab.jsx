import { useState } from 'react';
import {
  cardClass,
  btnPrimarySm,
  btnOutlineSm,
  formatCurrency,
  CLIENT_PROJECT_BADGE_MAP,
  MILESTONE_STATUS_BADGE_MAP,
} from '../clientConfig';

export default function ClientProjectsTab({
  projects,
  selectedProjectId,
  onSelectProject,
  messages,
  loading,
  loadingMessages,
  sendingMessage,
  onSendMessage,
  onRefresh,
  onGoToQuotes,
  onGoToDeliverables,
  onGoToPayments,
  onCreateNewRequest,
}) {
  const [messageText, setMessageText] = useState('');

  const selectedProject =
    projects.find((p) => p.id === selectedProjectId) || projects[0] || null;

  const activeCount = projects.filter((p) => p.status !== 'Đã đóng').length;
  const closedCount = projects.filter((p) => p.status === 'Đã đóng').length;
  const totalDeliverablesReady = projects.reduce(
    (sum, p) => sum + Number(p.ready_deliverables || 0),
    0
  );

  const submitChat = async (e) => {
    e.preventDefault();
    if (!selectedProject || !messageText.trim()) return;
    const ok = await onSendMessage(selectedProject.id, messageText);
    if (ok) setMessageText('');
  };

  return (
    <div className="space-y-5">
      {/* Thẻ chỉ số nhanh */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Dự án đang triển khai</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#154734]">{activeCount}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Đã hoàn tất &amp; đóng: {closedCount} dự án
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Hạng mục đã đạt QA nội bộ</div>
          <div className="mt-1.5 text-2xl font-extrabold text-sky-700">
            {totalDeliverablesReady}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Sẵn sàng kiểm thử tại mục Bàn giao &amp; Nghiệm thu
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Đầu mối phối hợp</div>
          <div className="mt-1.5 text-base font-extrabold text-[#10231b]">
            {selectedProject?.manager_name || 'Đang điều phối'}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Mọi trao đổi tiến độ đi qua Manager phụ trách
          </div>
        </div>
      </div>

      {/* Thanh hành động */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#6b7c74]">
          Chọn một dự án để xem chi tiết tiến độ tổng thể, các mốc bàn giao (Milestones) và nhắn tin trao đổi cùng Manager.
        </p>
        <button type="button" onClick={onRefresh} className={btnOutlineSm}>
          Làm mới tiến độ
        </button>
      </div>

      {loading ? (
        <div className={`${cardClass} py-10 text-center text-xs text-[#6b7c74]`}>
          Đang tải danh sách dự án của bạn...
        </div>
      ) : projects.length === 0 ? (
        <div className={`${cardClass} space-y-3 py-10 text-center`}>
          <p className="text-sm font-bold text-[#10231b]">
            Bạn chưa có dự án nào được kích hoạt triển khai.
          </p>
          <p className="text-xs text-[#6b7c74]">
            Sau khi bạn ký duyệt hợp đồng điện tử và Manager khởi tạo không gian dự án, tiến độ và cột mốc sẽ hiển thị ngay tại đây.
          </p>
          <div className="flex justify-center gap-2 pt-1">
            <button type="button" onClick={onGoToQuotes} className={btnOutlineSm}>
              Xem Báo giá &amp; Hợp đồng
            </button>
            <button type="button" onClick={onCreateNewRequest} className={btnPrimarySm}>
              + Gửi yêu cầu dịch vụ mới
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Cột trái: Danh sách dự án của Client */}
          <div className="space-y-3 lg:col-span-4">
            {projects.map((pr) => {
              const isSelected = selectedProject?.id === pr.id;
              const badge =
                CLIENT_PROJECT_BADGE_MAP[pr.status] ||
                'bg-slate-50 text-slate-700 border-slate-200';

              return (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => onSelectProject(pr.id)}
                  className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? 'border-[#154734] bg-[#f4faf6] shadow-xs'
                      : 'border-[#e4e8e5] bg-white hover:bg-[#fafbfa]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#154734]">
                      #PRJ-{String(pr.id).padStart(3, '0')} · {pr.contract_code}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge}`}
                    >
                      {pr.status}
                    </span>
                  </div>

                  <div className="mt-1.5 text-sm font-extrabold text-[#10231b]">
                    {pr.project_name}
                  </div>
                  <div className="mt-1 text-[11px] text-[#6b7c74]">
                    Phụ trách: <strong className="text-[#10231b]">{pr.manager_name || '—'}</strong>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#6b7c74]">
                    Thời gian: {pr.start_date} → {pr.end_date || 'Đang cập nhật'}
                  </div>

                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-[11px] font-bold text-[#154734]">
                      <span>Tiến độ tổng thể</span>
                      <span>{pr.progress_percent}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#e4e8e5]">
                      <div
                        className="h-full rounded-full bg-[#154734] transition-all"
                        style={{ width: `${pr.progress_percent}%` }}
                      />
                    </div>
                  </div>

                  {pr.unread_messages > 0 && (
                    <div className="mt-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      {pr.unread_messages} tin nhắn mới từ Manager
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Cột phải: Bảng điều khiển tiến độ, Milestones & Trao đổi Manager */}
          {selectedProject && (
            <div className="space-y-4 lg:col-span-8">
              {/* 1. Thông tin tổng quan dự án */}
              <div className={`${cardClass} space-y-4`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#154734]">
                        #PRJ-{String(selectedProject.id).padStart(3, '0')}
                      </span>
                      <span className="rounded-md bg-[#f1f4f2] px-2 py-0.5 text-[11px] font-semibold text-[#1d332a]">
                        Hợp đồng: {selectedProject.contract_code}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          CLIENT_PROJECT_BADGE_MAP[selectedProject.status] ||
                          'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {selectedProject.status}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-extrabold text-[#10231b]">
                      {selectedProject.project_name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#6b7c74]">
                      Khởi chạy: <strong>{selectedProject.start_date}</strong> · Dự kiến bàn giao cuối:{' '}
                      <strong>{selectedProject.end_date || 'Theo cột mốc thỏa thuận'}</strong>
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-[11px] text-[#6b7c74]">Tổng giá trị hợp đồng</div>
                    <div className="text-sm font-extrabold text-[#154734]">
                      {formatCurrency(selectedProject.total_value)}
                    </div>
                    <div className="text-[11px] text-[#6b7c74]">
                      Thanh toán: {selectedProject.paid_turns}/{selectedProject.payment_stages} đợt ·
                      Tối đa {selectedProject.max_free_revisions} lần sửa miễn phí
                    </div>
                  </div>
                </div>

                {/* Thanh tiến độ lớn */}
                <div className="rounded-xl bg-[#f7faf8] p-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-[#10231b]">
                    <span>Tiến độ hoàn thành tổng thể dự án</span>
                    <span className="text-sm font-extrabold text-[#154734]">
                      {selectedProject.progress_percent}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#dfe6e1]">
                    <div
                      className="h-full rounded-full bg-[#154734] transition-all"
                      style={{ width: `${selectedProject.progress_percent}%` }}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4a5d54]">
                    <span>
                      Manager điều phối:{' '}
                      <strong className="text-[#10231b]">{selectedProject.manager_name || '—'}</strong>
                      {selectedProject.manager_email ? ` (${selectedProject.manager_email})` : ''}
                      {selectedProject.manager_phone ? ` · ${selectedProject.manager_phone}` : ''}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={onGoToPayments} className={btnOutlineSm}>
                        Xem thanh toán
                      </button>
                      <button type="button" onClick={onGoToDeliverables} className={btnPrimarySm}>
                        Bàn giao &amp; Nghiệm thu ({selectedProject.ready_deliverables})
                      </button>
                    </div>
                  </div>
                </div>

                {/* Mục tiêu & phạm vi */}
                <div className="rounded-xl border border-[#e4e8e5] bg-white p-3.5 text-xs">
                  <div className="mb-1 font-bold text-[#10231b]">
                    Mục tiêu &amp; Phạm vi cam kết của dự án:
                  </div>
                  <p className="whitespace-pre-line leading-relaxed text-[#3a4d44]">
                    {selectedProject.objectives}
                  </p>
                </div>

                {/* Tổng kết nếu dự án đã đóng */}
                {selectedProject.status === 'Đã đóng' && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
                    <div className="font-extrabold">
                      ✓ Dự án đã hoàn tất nghiệm thu và đóng chính thức.
                    </div>
                    {selectedProject.lessons_learned && (
                      <p className="mt-1 whitespace-pre-line">{selectedProject.lessons_learned}</p>
                    )}
                    <p className="mt-1.5 text-[11px] text-emerald-800">
                      Mọi nhu cầu bảo trì hoặc phát triển thêm tính năng mới sau khi đóng dự án vui lòng gửi thành Yêu cầu dịch vụ mới.
                    </p>
                  </div>
                )}
              </div>

              {/* 2. Lộ trình Cột mốc triển khai (Milestones) */}
              <div className={`${cardClass} space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-[#10231b]">
                      Lộ trình các cột mốc bàn giao (Milestones)
                    </h4>
                    <p className="text-[11px] text-[#6b7c74]">
                      Các đầu việc nội bộ của đội ngũ thực thi được quản lý tập trung qua Manager để đảm bảo tiến độ cam kết.
                    </p>
                  </div>
                </div>

                {(!selectedProject.milestones || selectedProject.milestones.length === 0) ? (
                  <p className="text-xs text-[#6b7c74]">
                    Manager chưa cập nhật danh sách cột mốc chi tiết cho dự án này.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {selectedProject.milestones.map((ms, idx) => {
                      const msStatus = ms.status || 'Chưa bắt đầu';
                      const msBadge =
                        MILESTONE_STATUS_BADGE_MAP[msStatus] ||
                        'bg-slate-100 text-slate-600 border-slate-200';

                      return (
                        <div
                          key={idx}
                          className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#e4e8e5] bg-[#fafbfa] p-3.5 text-xs"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-[#154734] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                                M{idx + 1}
                              </span>
                              <span className="font-extrabold text-[#10231b]">{ms.name}</span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${msBadge}`}
                              >
                                {msStatus}
                              </span>
                            </div>
                            {ms.deliverable && (
                              <div className="text-[11px] text-[#4a5d54]">
                                Sản phẩm dự kiến: <strong>{ms.deliverable}</strong>
                              </div>
                            )}
                          </div>

                          <div className="text-right">
                            <div className="text-[10px] text-[#6b7c74]">Ngày bàn giao dự kiến</div>
                            <div className="font-mono text-xs font-bold text-[#154734]">
                              {ms.due_date || 'Đang ấn định'}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Trao đổi trực tiếp với Manager phụ trách */}
              <div className={`${cardClass} space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-[#10231b]">
                      Trao đổi tiến độ trực tiếp với Manager
                    </h4>
                    <p className="text-[11px] text-[#6b7c74]">
                      Gửi câu hỏi về cột mốc, bổ sung tài nguyên đầu vào hoặc yêu cầu cập nhật tiến độ mới nhất.
                    </p>
                  </div>
                </div>

                <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-xl border border-[#e4e8e5] bg-[#f8faf8] p-3.5">
                  {loadingMessages ? (
                    <p className="py-6 text-center text-xs text-[#6b7c74]">
                      Đang tải lịch sử trao đổi...
                    </p>
                  ) : messages.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#6b7c74]">
                      Chưa có tin nhắn nào. Hãy gửi lời nhắn cho Manager nếu bạn cần trao đổi thêm về tiến độ dự án.
                    </p>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.key}
                        className={`flex flex-col ${m.is_mine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs ${
                            m.is_mine
                              ? 'bg-[#154734] text-white'
                              : 'border border-[#dfe4e0] bg-white text-[#10231b]'
                          }`}
                        >
                          <div
                            className={`mb-0.5 text-[10px] font-bold ${
                              m.is_mine ? 'text-emerald-100' : 'text-[#154734]'
                            }`}
                          >
                            {m.sender_name} ({m.sender_role || 'Thành viên'})
                          </div>
                          <p className="whitespace-pre-line leading-relaxed">{m.content}</p>
                        </div>
                        <span className="mt-1 px-1 text-[10px] text-[#7a8b83]">
                          {new Date(m.created_at).toLocaleString('vi-VN')}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {selectedProject.status !== 'Đã đóng' ? (
                  <form onSubmit={submitChat} className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      placeholder="Nhập nội dung trao đổi tiến độ gửi Manager..."
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      className="min-w-[240px] flex-1 rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
                    />
                    <button
                      type="submit"
                      disabled={sendingMessage || !messageText.trim()}
                      className={btnPrimarySm}
                    >
                      {sendingMessage ? 'Đang gửi...' : 'Gửi Manager'}
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between rounded-xl bg-[#f5f7f6] px-3.5 py-2.5 text-xs text-[#6b7c74]">
                    <span>Dự án đã đóng nên hộp thoại trao đổi chỉ ở chế độ xem lịch sử.</span>
                    <button type="button" onClick={onCreateNewRequest} className={btnOutlineSm}>
                      + Tạo yêu cầu mới
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}