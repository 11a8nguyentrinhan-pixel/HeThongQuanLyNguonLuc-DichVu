import { useState } from 'react';
import {
  cardClass,
  btnPrimarySm,
  btnOutlineSm,
  MEMBER_TASK_STATUS_BADGE,
  PRIORITY_BADGE,
} from '../memberConfig';

const FILTERS = ['ALL', 'Mới tạo', 'Đang làm', 'Bị chặn', 'Chờ duyệt', 'Đã đóng'];

export default function MemberTasksTab({
  tasks,
  statusFilter,
  setStatusFilter,
  loading,
  submitting,
  onAcceptOrResume,
  onOpenBlockModal,
  onOpenSubmitModal,
  onOpenTimerModal,
  onRefresh,
}) {
  const [expandedId, setExpandedId] = useState(null);

  return (
    <div className="space-y-4">
      {/* Bộ lọc trạng thái */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                statusFilter === st
                  ? 'bg-[#154734] text-white'
                  : 'border border-[#dfe4e0] bg-white text-[#10231b] hover:bg-[#f5f7f6]'
              }`}
            >
              {st === 'ALL' ? 'Tất cả' : st}
            </button>
          ))}
        </div>
        <button type="button" onClick={onRefresh} className={btnOutlineSm}>
          Làm mới
        </button>
      </div>

      {/* Danh sách Task thật từ SQL Server */}
      <div className={cardClass}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#10231b]">
            Quản lý trạng thái thực thi Task ({tasks.length})
          </h3>
          <span className="text-[11px] text-[#6b7c74]">
            Member không được tự sửa hạn chót — nếu thiếu thông tin hoặc kẹt tiến độ, hãy nhấn Báo bị chặn.
          </span>
        </div>

        {loading ? (
          <p className="py-8 text-center text-xs text-[#6b7c74]">
            Đang tải danh sách công việc được giao...
          </p>
        ) : tasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#cfd8d3] py-10 text-center text-xs text-[#6b7c74]">
            Chưa có công việc nào ở bộ lọc này. Khi Manager phân bổ Task cho bạn, danh sách sẽ hiển thị ngay tại đây.
          </div>
        ) : (
          <div className="divide-y divide-[#eef2ef]">
            {tasks.map((t) => {
              const badge =
                MEMBER_TASK_STATUS_BADGE[t.status] ||
                'bg-slate-50 text-slate-700 border-slate-200';
              const prio = PRIORITY_BADGE[t.priority] || 'bg-slate-100 text-slate-700';
              const isClosed = ['Hoàn thành', 'Đã đóng'].includes(t.status);
              const isExpanded = expandedId === t.id;

              return (
                <div key={t.id} className="space-y-3 py-4 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-[#154734]">
                          TSK-{String(t.id).padStart(3, '0')}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge}`}
                        >
                          {t.status}
                        </span>
                        <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${prio}`}>
                          Ưu tiên: {t.priority}
                        </span>
                        {t.is_backup && (
                          <span className="rounded-md bg-purple-50 px-2 py-0.5 text-[10px] font-bold text-purple-700">
                            Vai trò: Hỗ trợ Backup
                          </span>
                        )}
                        {t.notify_24h_sent && (
                          <span className="text-[11px] font-semibold text-amber-700">
                            🔔 Đã báo trước 24h
                          </span>
                        )}
                      </div>

                      <h4 className="mt-1.5 text-sm font-extrabold text-[#10231b]">
                        {t.task_name}
                      </h4>
                      <p className="mt-0.5 text-xs text-[#6b7c74]">
                        {t.contract_code} · <strong className="text-[#10231b]">{t.project_name}</strong> ·
                        Hạn chót: <strong className="text-rose-700">{t.due_date}</strong> ·
                        Manager: <strong>{t.manager_name || '—'}</strong> ·
                        Đã ghi: <strong>{Number(t.total_hours || 0).toFixed(2)}h</strong>
                      </p>
                    </div>

                    {/* Nhóm nút thao tác */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : t.id)}
                        className={btnOutlineSm}
                      >
                        {isExpanded ? 'Ẩn chi tiết' : 'Xem chi tiết'}
                      </button>

                      {!isClosed && t.status !== 'Đang làm' && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => onAcceptOrResume(t)}
                          className={btnOutlineSm}
                        >
                          {t.status === 'Mới tạo' ? 'Tiếp nhận & Đang làm' : 'Tiếp tục Đang làm'}
                        </button>
                      )}

                      {!isClosed && t.status === 'Đang làm' && (
                        <button
                          type="button"
                          onClick={() => onOpenTimerModal(t.id)}
                          className={btnOutlineSm}
                        >
                          ⏱ Ghi giờ
                        </button>
                      )}

                      {!isClosed && t.status !== 'Bị chặn' && t.status !== 'Chờ duyệt' && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => onOpenBlockModal(t)}
                          className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Báo bị chặn
                        </button>
                      )}

                      {!isClosed && t.status !== 'Chờ duyệt' && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => onOpenSubmitModal(t)}
                          className={btnPrimarySm}
                        >
                          Nộp kết quả
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Cảnh báo nếu đang bị chặn hoặc QA trả về */}
                  {t.status === 'Bị chặn' && t.blocked_reason && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-xs text-rose-800">
                      <strong>Giải trình điểm nghẽn đang chờ Manager hỗ trợ: </strong>
                      {t.blocked_reason}
                    </div>
                  )}

                  {['Trả lại sửa', 'Chưa đạt'].includes(t.latest_qa_status) && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
                      <strong>QA trả lại yêu cầu chỉnh sửa: </strong>
                      {t.latest_manager_comment || 'Vui lòng rà soát lại tiêu chí và nộp bản mới.'}
                    </div>
                  )}

                  {/* Khung chi tiết đầu vào, tiêu chí hoàn thành & lịch sử thay đổi */}
                  {isExpanded && (
                    <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#f8faf8] p-3.5 text-xs md:grid-cols-2">
                      <div>
                        <div className="mb-1 font-bold text-[#10231b]">
                          Mô tả yêu cầu &amp; Liên kết tài liệu nguồn:
                        </div>
                        <p className="whitespace-pre-line text-[#3a4d44]">{t.description}</p>
                      </div>
                      <div>
                        <div className="mb-1 font-bold text-[#10231b]">
                          Tiêu chí hoàn thành (Acceptance Criteria):
                        </div>
                        <p className="whitespace-pre-line text-[#3a4d44]">{t.criteria}</p>
                      </div>

                      {t.change_history?.length > 0 && (
                        <div className="border-t border-[#e4e8e5] pt-2.5 md:col-span-2">
                          <div className="mb-1 font-bold text-amber-900">
                            Lịch sử điều chỉnh từ Manager ({t.change_history.length}):
                          </div>
                          {t.change_history.map((log, i) => (
                            <div key={i} className="text-[11px] text-[#4a5d54]">
                              • <strong>{log.changed_by}</strong>:{' '}
                              {(log.changes || []).join(', ')} — <em>Lý do: {log.reason}</em>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}