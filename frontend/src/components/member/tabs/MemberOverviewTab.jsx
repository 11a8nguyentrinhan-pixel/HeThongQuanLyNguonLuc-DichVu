import { cardClass, btnPrimarySm, MEMBER_TASK_STATUS_BADGE } from '../memberConfig';

export default function MemberOverviewTab({
  kpiScore,
  stats,
  tasks,
  activeTimer,
  onOpenTasks,
  onOpenTimesheet,
}) {
  const priorityTasks = tasks
    .filter((t) => !['Hoàn thành', 'Đã đóng'].includes(t.status))
    .slice(0, 5);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Task mới cần tiếp nhận</div>
          <div className="mt-1.5 text-2xl font-extrabold text-sky-700">{stats.newTasks}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">Đang làm: {stats.inProgress} Task</div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Task đang bị chặn</div>
          <div className="mt-1.5 text-2xl font-extrabold text-rose-700">{stats.blocked}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">Chờ QA duyệt: {stats.waitingReview}</div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Tổng giờ công Timesheet</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#154734]">{stats.totalHours}h</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            {activeTimer ? '● Đang bấm giờ trực tiếp' : 'Chưa có phiên bấm giờ nào chạy'}
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Điểm KPI tích lũy</div>
          <div className="mt-1.5 text-2xl font-extrabold text-emerald-700">{kpiScore}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Cập nhật theo tiến độ &amp; chất lượng QA
          </div>
        </div>
      </div>

      <div className={cardClass}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#10231b]">
              Công việc ưu tiên cần xử lý ngay
            </h3>
            <p className="text-xs text-[#6b7c74]">
              Hiển thị trực tiếp các Task Manager đã phân bổ cho bạn.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onOpenTimesheet} className={btnPrimarySm}>
              Mở Timesheet
            </button>
            <button type="button" onClick={onOpenTasks} className={btnPrimarySm}>
              Xem toàn bộ Task →
            </button>
          </div>
        </div>

        {priorityTasks.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#6b7c74]">
            Hiện bạn không còn Task nào đang mở.
          </p>
        ) : (
          <div className="divide-y divide-[#eef2ef]">
            {priorityTasks.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#154734]">
                      #TSK-{String(t.id).padStart(3, '0')}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        MEMBER_TASK_STATUS_BADGE[t.status] || 'bg-slate-50 text-slate-700'
                      }`}
                    >
                      {t.status}
                    </span>
                    {t.notify_24h_sent && (
                      <span className="text-[11px] font-semibold text-amber-700">
                        🔔 Đã báo trước 24h
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-[#10231b]">{t.task_name}</div>
                  <div className="text-xs text-[#6b7c74]">
                    {t.project_name} · Hạn chót: <strong className="text-rose-700">{t.due_date}</strong>
                  </div>
                </div>
                <button type="button" onClick={onOpenTasks} className={btnPrimarySm}>
                  Xử lý
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}