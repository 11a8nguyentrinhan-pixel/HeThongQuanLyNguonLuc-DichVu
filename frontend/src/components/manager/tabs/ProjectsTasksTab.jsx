import { useState } from 'react';
import {
  cardClass,
  btnPrimarySm,
  btnOutlineSm,
  formatCurrency,
  PROJECT_STATUS_BADGE_MAP,
  TASK_STATUS_BADGE_MAP,
  TASK_PRIORITY_BADGE_MAP,
} from '../managerConfig';

export default function ProjectsTasksTab({
  readyContracts,
  projects,
  tasks,
  members,
  selectedProjectId,
  onSelectProject,
  loading,
  onCreateProject,
  onEditProject,
  onCreateTask,
  onEditTask,
  onRefresh,
  messages = [],
  loadingMessages = false,
  sendingMessage = false,
  onSendMessage,
  onRefreshMessages,
}) {

  const [subTab, setSubTab] = useState('workspace'); // ready | workspace | workload
  const [expandedHistoryId, setExpandedHistoryId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const selectedProject = projects.find((p) => p.id === selectedProjectId) || projects[0] || null;
  const projectTasks = selectedProject
    ? tasks.filter((t) => t.project_id === selectedProject.id)
    : [];
  const handleReplySubmit = async (e) => {
    e.preventDefault();
    if (!selectedProject || !replyText.trim() || !onSendMessage) return;
    const ok = await onSendMessage(selectedProject.id, replyText);
    if (ok) setReplyText('');
  };
  return (
    <div className="space-y-5">
      {/* Thẻ chỉ số nhanh */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Hợp đồng chờ khởi tạo dự án</div>
          <div className="mt-1.5 text-2xl font-extrabold text-amber-700">
            {readyContracts.length}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Hợp đồng đã được Client ký kết điện tử
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Dự án đang vận hành</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#154734]">{projects.length}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Tổng cộng {tasks.length} Task đã phân rã
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Nhân sự Member sẵn sàng</div>
          <div className="mt-1.5 text-2xl font-extrabold text-sky-700">{members.length}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Tự động báo trước 24h &amp; lưu Audit khi sửa Task
          </div>
        </div>
      </div>

      {/* Thanh chuyển 3 phân mục */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'ready', label: `1. Hợp đồng chờ khởi tạo (${readyContracts.length})` },
            { key: 'workspace', label: `2. Dự án & Phân công Task (${projects.length})` },
            { key: 'workload', label: `3. Tải công việc Member (${members.length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSubTab(tab.key)}
              className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
                subTab === tab.key
                  ? 'bg-[#154734] text-white'
                  : 'border border-[#dfe4e0] bg-white text-[#10231b] hover:bg-[#f5f7f6]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={onRefresh} className={btnOutlineSm}>
          Làm mới
        </button>
      </div>

      {loading ? (
        <div className={`${cardClass} text-center text-sm text-[#6b7c74]`}>
          Đang tải không gian Dự án &amp; Phân công...
        </div>
      ) : (
        <>
          {/* PHÂN MỤC 1: HỢP ĐỒNG ĐÃ KÝ CHỜ KHỞI TẠO DỰ ÁN */}
          {subTab === 'ready' && (
            <div className="space-y-3">
              {readyContracts.length === 0 ? (
                <div className={`${cardClass} py-10 text-center text-xs text-[#6b7c74]`}>
                  Không có hợp đồng nào đang chờ khởi tạo dự án. Hãy kiểm tra hợp đồng đã được Client ký ở tab Báo giá &amp; Hợp đồng.
                </div>
              ) : (
                readyContracts.map((ct) => {
                  const isDepositPaid = Boolean(ct.turn1_paid);
                  const turn1Status = ct.turn1_status || 'Chờ thanh toán';

                  const depositBadge = isDepositPaid
                    ? {
                        text: '✓ Đã thanh toán Đợt 1 (Đủ điều kiện khởi tạo)',
                        cls: 'border-emerald-200 bg-emerald-50 text-emerald-700',
                      }
                    : turn1Status === 'Chờ đối soát'
                      ? {
                          text: '⏳ Đợt 1 đang chờ Admin đối soát',
                          cls: 'border-sky-200 bg-sky-50 text-sky-700',
                        }
                      : turn1Status === 'Lỗi / Thiếu tiền'
                        ? {
                            text: '⚠ Đợt 1 bị lỗi / thiếu tiền',
                            cls: 'border-rose-200 bg-rose-50 text-rose-700',
                          }
                        : {
                            text: '🔒 Chờ Client thanh toán Đợt 1 (Đặt cọc)',
                            cls: 'border-amber-200 bg-amber-50 text-amber-800',
                          };

                  return (
                    <div key={ct.id} className={`${cardClass} space-y-3`}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-extrabold text-[#154734]">
                              {ct.contract_code}
                            </span>
                            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                              {ct.status}
                            </span>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${depositBadge.cls}`}
                            >
                              {depositBadge.text}
                            </span>
                            <span className="rounded-md bg-[#f1f4f2] px-2 py-0.5 text-[11px] font-semibold text-[#1d332a]">
                              Đã thanh toán: {ct.paid_turns}/{ct.payment_stages} đợt
                            </span>
                          </div>
                          <h4 className="mt-1.5 text-sm font-extrabold text-[#10231b]">
                            {ct.request_title}
                          </h4>
                          <p className="mt-0.5 text-xs text-[#6b7c74]">
                            Client: <strong className="text-[#10231b]">{ct.client_name}</strong> (
                            {ct.client_id}) · Ngày ký:{' '}
                            <strong className="text-[#10231b]">
                              {ct.signed_date
                                ? new Date(ct.signed_date).toLocaleString('vi-VN')
                                : '—'}
                            </strong>
                          </p>
                        </div>

                        <div className="text-right">
                          <div className="text-[11px] text-[#6b7c74]">Giá trị hợp đồng</div>
                          <div className="text-sm font-extrabold text-[#154734]">
                            {formatCurrency(ct.total_value)}
                          </div>
                          {ct.turn1_amount != null && (
                            <div className="text-[11px] font-semibold text-[#4a5d54]">
                              Cọc Đợt 1: {formatCurrency(ct.turn1_amount)}
                            </div>
                          )}
                          <div className="text-[11px] text-[#6b7c74]">
                            Tối đa {ct.max_free_revisions} lần sửa miễn phí
                          </div>
                        </div>
                      </div>

                      {!isDepositPaid && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                          <strong>Trạng thái Chờ kích hoạt (Pending):</strong> Hợp đồng chưa thể khởi
                          tạo dự án cho đến khi Client hoàn tất thanh toán <strong>Đợt 1 (Đặt cọc)</strong>{' '}
                          và được Cổng thanh toán hoặc Admin xác nhận <strong>Đã thanh toán</strong>.
                        </div>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={!isDepositPaid}
                          onClick={() => onCreateProject(ct)}
                          className={btnPrimarySm}
                        >
                          {isDepositPaid
                            ? '+ Khởi tạo Không gian Dự án →'
                            : 'Chờ hoàn tất Đợt 1 để khởi tạo'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* PHÂN MỤC 2: KHÔNG GIAN DỰ ÁN & PHÂN RÃ TASK */}
          {subTab === 'workspace' && (
            <>
              {projects.length === 0 ? (
                <div className={`${cardClass} py-10 text-center text-xs text-[#6b7c74]`}>
                  Chưa có dự án nào được khởi tạo. Vào mục "1. Hợp đồng chờ khởi tạo" để tạo dự án đầu tiên.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Cột trái: Danh sách dự án */}
                  <div className="space-y-3 lg:col-span-4">
                    {projects.map((pr) => {
                      const active = selectedProject?.id === pr.id;
                      const badge =
                        PROJECT_STATUS_BADGE_MAP[pr.status] ||
                        'bg-slate-50 text-slate-700 border-slate-200';
                      const percent =
                        pr.total_tasks > 0
                          ? Math.round((pr.done_tasks / pr.total_tasks) * 100)
                          : 0;

                      return (
                        <button
                          key={pr.id}
                          type="button"
                          onClick={() => onSelectProject(pr.id)}
                          className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition ${
                            active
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
                            Client: {pr.client_name} · Bắt đầu: {pr.start_date}
                          </div>
                          <div className="mt-2.5">
                            <div className="mb-1 flex justify-between text-[11px] font-semibold text-[#4a5d54]">
                              <span>Tiến độ Task</span>
                              <span>
                                {pr.done_tasks}/{pr.total_tasks} ({percent}%)
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e4e8e5]">
                              <div className="h-full rounded-full bg-[#154734]" style={{ width: `${percent}%` }}/>
                              </div>
                            </div>
                            {Number(pr.unread_messages || 0) > 0 && (
                            <div className="mt-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              {pr.unread_messages} tin nhắn mới từ Client
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Cột phải: Chi tiết dự án, Milestones & Bảng phân công Task */}
                  {selectedProject && (
                    <div className="space-y-4 lg:col-span-8">
                      {/* Thẻ tổng quan dự án */}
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
                            </div>
                            <h3 className="mt-1 text-base font-extrabold text-[#10231b]">
                              {selectedProject.project_name}
                            </h3>
                            <p className="mt-0.5 text-xs text-[#6b7c74]">
                              Client: <strong>{selectedProject.client_name}</strong> · Khởi chạy:{' '}
                              <strong>{selectedProject.start_date}</strong> · Dự kiến kết thúc:{' '}
                              <strong>{selectedProject.end_date || 'Chưa ấn định'}</strong>
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => onEditProject(selectedProject)}
                              className={btnOutlineSm}
                            >
                              Cập nhật Dự án / Rủi ro
                            </button>
                            <button
                              type="button"
                              onClick={() => onCreateTask(selectedProject)}
                              className={btnPrimarySm}
                            >
                              + Phân rã &amp; Giao Task
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div className="rounded-xl bg-[#f8faf8] p-3 text-xs">
                            <div className="mb-1 font-bold text-[#10231b]">
                              Mục tiêu &amp; Phạm vi triển khai:
                            </div>
                            <p className="whitespace-pre-line text-[#3a4d44]">
                              {selectedProject.objectives}
                            </p>
                          </div>
                          <div className="rounded-xl bg-[#f8faf8] p-3 text-xs">
                            <div className="mb-1 font-bold text-[#10231b]">
                              Đánh giá rủi ro &amp; Đầu vào Client:
                            </div>
                            <p className="whitespace-pre-line text-[#3a4d44]">
                              {selectedProject.risk_assessment || 'Chưa ghi nhận rủi ro đặc biệt.'}
                            </p>
                          </div>
                        </div>

                        {/* Danh sách Milestones */}
                        <div>
                          <div className="mb-2 text-xs font-bold text-[#10231b]">
                            Các cột mốc bàn giao (Milestones):
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {(selectedProject.milestones || []).map((ms, idx) => (
                              <div
                                key={idx}
                                className="rounded-xl border border-[#e4e8e5] bg-white px-3 py-2 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[#154734]">
                                    M{idx + 1}. {ms.name}
                                  </span>
                                  <span className="font-mono text-[11px] text-[#6b7c74]">
                                    {ms.due_date || '—'}
                                  </span>
                                </div>
                                {ms.deliverable && (
                                  <div className="mt-1 text-[11px] text-[#4a5d54]">
                                    Đầu ra: {ms.deliverable}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Danh sách Task đã phân công */}
                      <div className={`${cardClass} space-y-3`}>
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-extrabold text-[#10231b]">
                            Danh sách Công việc (WBS Tasks · {projectTasks.length})
                          </h4>
                          <span className="text-[11px] text-[#6b7c74]">
                            Mọi thay đổi đều lưu vết lịch sử Audit (change_history)
                          </span>
                        </div>

                        {projectTasks.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-[#cfd8d3] py-8 text-center text-xs text-[#6b7c74]">
                            Dự án chưa có Task nào. Bấm <strong>+ Phân rã &amp; Giao Task</strong> để phân bổ cho Member.
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {projectTasks.map((t) => {
                              const statusBadge =
                                TASK_STATUS_BADGE_MAP[t.status] ||
                                'bg-slate-50 text-slate-700 border-slate-200';
                              const prioBadge =
                                TASK_PRIORITY_BADGE_MAP[t.priority] ||
                                'bg-slate-100 text-slate-700';
                              const historyCount = t.change_history?.length || 0;

                              return (
                                <div
                                  key={t.id}
                                  className="space-y-2.5 rounded-xl border border-[#e4e8e5] p-4"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-[#154734]">
                                          #TSK-{String(t.id).padStart(3, '0')}
                                        </span>
                                        <span
                                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadge}`}
                                        >
                                          {t.status}
                                        </span>
                                        <span
                                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${prioBadge}`}
                                        >
                                          Ưu tiên: {t.priority}
                                        </span>
                                        {t.notify_24h_sent && (
                                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                            ✓ Đã bật báo trước 24h
                                          </span>
                                        )}
                                      </div>
                                      <h5 className="mt-1 text-sm font-extrabold text-[#10231b]">
                                        {t.task_name}
                                      </h5>
                                    </div>

                                    <div className="text-right text-xs">
                                      <div className="text-[11px] text-[#6b7c74]">Hạn chót</div>
                                      <div className="font-mono font-bold text-rose-700">
                                        {t.due_date}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 gap-2 rounded-lg bg-[#f8faf8] p-2.5 text-xs sm:grid-cols-2">
                                    <div>
                                      <span className="font-bold text-[#10231b]">Mô tả &amp; Tài liệu: </span>
                                      <span className="text-[#3a4d44]">{t.description}</span>
                                    </div>
                                    <div>
                                      <span className="font-bold text-[#10231b]">Tiêu chí hoàn thành: </span>
                                      <span className="text-[#3a4d44]">{t.criteria}</span>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                                    <div className="flex flex-wrap gap-3 text-[11px] text-[#6b7c74]">
                                      <span>
                                        Thực hiện chính:{' '}
                                        <strong className="text-[#10231b]">
                                          {t.member_name || t.member_id} ({t.member_id})
                                        </strong>
                                      </span>
                                      {t.backup_member_id && (
                                        <span>
                                          Backup:{' '}
                                          <strong className="text-[#10231b]">
                                            {t.backup_member_name || t.backup_member_id} (
                                            {t.backup_member_id})
                                          </strong>
                                        </span>
                                      )}
                                    </div>

                                    <div className="flex flex-wrap gap-2">
                                      {historyCount > 0 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedHistoryId(
                                              expandedHistoryId === t.id ? null : t.id
                                            )
                                          }
                                          className="cursor-pointer rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800"
                                        >
                                          Lịch sử thay đổi ({historyCount})
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => onEditTask(selectedProject, t)}
                                        className={btnOutlineSm}
                                      >
                                        Điều chỉnh / Đổi người
                                      </button>
                                    </div>
                                  </div>

                                  {/* Khung xem vết Audit change_history */}
                                  {expandedHistoryId === t.id && historyCount > 0 && (
                                    <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-[11px]">
                                      <div className="font-bold text-amber-900">
                                        Nhật ký kiểm toán thay đổi phân công (change_history):
                                      </div>
                                      {t.change_history.map((log, i) => (
                                        <div
                                          key={i}
                                          className="rounded-lg bg-white p-2 text-[#3a4d44] shadow-2xs"
                                        >
                                          <div className="flex flex-wrap justify-between font-semibold text-[#10231b]">
                                            <span>{log.changed_by}</span>
                                            <span>
                                              {log.changed_at
                                                ? new Date(log.changed_at).toLocaleString('vi-VN')
                                                : ''}
                                            </span>
                                          </div>
                                          <div className="mt-0.5 text-amber-900">
                                            <strong>Lý do:</strong> {log.reason}
                                          </div>
                                          <div className="mt-0.5 text-[#6b7c74]">
                                            {(log.changes || []).join(' · ')}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                      {/* Khung trao đổi tiến độ trực tiếp với Client */}
                      <div className={`${cardClass} space-y-3`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-extrabold text-[#10231b]">
                              Trao đổi tiến độ trực tiếp với Client ({selectedProject.client_name})
                            </h4>
                            <p className="text-[11px] text-[#6b7c74]">
                              Giải đáp câu hỏi về cột mốc, yêu cầu tài nguyên đầu vào và đồng bộ trực tiếp sang Client Portal.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRefreshMessages?.(selectedProject.id)}
                            className={btnOutlineSm}
                          >
                            Làm mới tin nhắn
                          </button>
                        </div>

                        <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-xl border border-[#e4e8e5] bg-[#f8faf8] p-3.5">
                          {loadingMessages ? (
                            <p className="py-6 text-center text-xs text-[#6b7c74]">
                              Đang tải lịch sử trao đổi...
                            </p>
                          ) : messages.length === 0 ? (
                            <p className="py-6 text-center text-xs text-[#6b7c74]">
                              Chưa có tin nhắn nào giữa bạn và Client trong dự án này.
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
                          <form onSubmit={handleReplySubmit} className="flex flex-wrap gap-2">
                            <input
                              type="text"
                              placeholder={`Nhập phản hồi tiến độ gửi ${selectedProject.client_name}...`}
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              className="min-w-[240px] flex-1 rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
                            />
                            <button
                              type="submit"
                              disabled={sendingMessage || !replyText.trim()}
                              className={btnPrimarySm}
                            >
                              {sendingMessage ? 'Đang gửi...' : 'Gửi phản hồi Client'}
                            </button>
                          </form>
                        ) : (
                          <p className="rounded-xl bg-[#f5f7f6] px-3.5 py-2 text-xs text-[#6b7c74]">
                            Dự án đã đóng nên chỉ giữ lịch sử trao đổi ở chế độ xem.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* PHÂN MỤC 3: TẢI CÔNG VIỆC (WORKLOAD) CỦA MEMBER */}
          {subTab === 'workload' && (
            <div className={cardClass}>
              <h4 className="mb-3 text-sm font-extrabold text-[#10231b]">
                Biểu đồ tải công việc hiện tại của đội ngũ Member (Workload &amp; KPI)
              </h4>
              {members.length === 0 ? (
                <p className="text-xs text-[#6b7c74]">
                  Chưa có tài khoản Member nào ở trạng thái Active. Hãy nhờ Admin kích hoạt tài khoản Member trước.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#e4e8e5]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f7faf8] text-[11px] font-bold text-[#4a5d54]">
                      <tr>
                        <th className="px-3.5 py-2.5">Mã NV</th>
                        <th className="px-3.5 py-2.5">Họ và tên</th>
                        <th className="px-3.5 py-2.5">Liên hệ</th>
                        <th className="px-3.5 py-2.5 text-center">Task chính đang làm</th>
                        <th className="px-3.5 py-2.5 text-center">Task Backup</th>
                        <th className="px-3.5 py-2.5 text-center">Điểm KPI</th>
                        <th className="px-3.5 py-2.5 text-right">Độ sẵn sàng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef2ef]">
                      {members.map((mb) => {
                        const load = Number(mb.active_tasks || 0);
                        const statusLabel =
                          load === 0
                            ? { text: 'Rảnh (Ưu tiên giao)', cls: 'bg-emerald-50 text-emerald-700' }
                            : load <= 3
                              ? { text: 'Đang ổn định', cls: 'bg-sky-50 text-sky-700' }
                              : { text: 'Tải cao (Cân nhắc)', cls: 'bg-rose-50 text-rose-700' };

                        return (
                          <tr key={mb.id}>
                            <td className="px-3.5 py-3 font-mono font-bold text-[#154734]">
                              {mb.id}
                            </td>
                            <td className="px-3.5 py-3 font-bold text-[#10231b]">{mb.full_name}</td>
                            <td className="px-3.5 py-3 text-[#4a5d54]">
                              {mb.email}
                              {mb.phone ? ` · ${mb.phone}` : ''}
                            </td>
                            <td className="px-3.5 py-3 text-center font-extrabold text-[#10231b]">
                              {load}
                            </td>
                            <td className="px-3.5 py-3 text-center text-[#4a5d54]">
                              {mb.backup_tasks || 0}
                            </td>
                            <td className="px-3.5 py-3 text-center font-bold text-[#154734]">
                              {mb.kpi_score}
                            </td>
                            <td className="px-3.5 py-3 text-right">
                              <span
                                className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusLabel.cls}`}
                              >
                                {statusLabel.text}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}