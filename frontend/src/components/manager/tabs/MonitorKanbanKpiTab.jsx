import { useState } from 'react';
import {
  cardClass,
  btnPrimarySm,
  btnOutlineSm,
  TASK_PRIORITY_BADGE_MAP,
} from '../managerConfig';

const KANBAN_COLUMNS = [
  {
    key: 'Mới tạo',
    label: 'Cần làm (Mới tạo)',
    headerCls: 'bg-slate-100 text-slate-800 border-slate-200',
    match: (st) => st === 'Mới tạo',
  },
  {
    key: 'Đang làm',
    label: 'Đang làm (In Progress)',
    headerCls: 'bg-sky-50 text-sky-800 border-sky-200',
    match: (st) => st === 'Đang làm',
  },
  {
    key: 'Bị chặn',
    label: 'Bị chặn (Blocked)',
    headerCls: 'bg-rose-50 text-rose-800 border-rose-200',
    match: (st) => st === 'Bị chặn',
  },
  {
    key: 'Chờ duyệt',
    label: 'Chờ duyệt QA',
    headerCls: 'bg-amber-50 text-amber-800 border-amber-200',
    match: (st) => st === 'Chờ duyệt',
  },
  {
    key: 'Hoàn thành',
    label: 'Hoàn thành / Đã đóng',
    headerCls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    match: (st) => ['Hoàn thành', 'Đã đóng'].includes(st),
  },
];

const getTodayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

export default function MonitorKanbanKpiTab({
  projects,
  tasks,
  members,
  timesheets,
  stats,
  projectFilter,
  setProjectFilter,
  memberFilter,
  setMemberFilter,
  loading,
  submitting,
  onOpenResolveModal,
  onOpenKpiModal,
  onSaveWeeklyRisk,
  onRefresh,
}) {
  const [subTab, setSubTab] = useState('kanban'); // kanban | timesheet | kpi | weekly
  const [riskDrafts, setRiskDrafts] = useState({});
  const today = getTodayLocal();

  return (
    <div className="space-y-5">
      {/* 4 thẻ chỉ số Daily & Weekly Tracking */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Task đang Bị chặn (Blocked)</div>
          <div className="mt-1.5 text-2xl font-extrabold text-rose-700">{stats.blockedCount}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Cần Manager tháo gỡ hoặc điều động Backup
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Task quá hạn chưa đóng</div>
          <div className="mt-1.5 text-2xl font-extrabold text-amber-700">{stats.overdueCount}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Chờ duyệt QA nội bộ: {stats.waitingQa} Task
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Tổng giờ công Timesheet</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#154734]">{stats.totalHours}h</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            {stats.activeTimers > 0
              ? `● ${stats.activeTimers} nhân sự đang bấm giờ trực tiếp`
              : 'Không có phiên bấm giờ nào đang chạy'}
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Tổng đầu việc giám sát</div>
          <div className="mt-1.5 text-2xl font-extrabold text-sky-700">{stats.totalTasks}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Thuộc {projects.length} dự án · {members.length} Member
          </div>
        </div>
      </div>

      {/* Thanh chuyển góc nhìn & Bộ lọc Dự án / Member */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'kanban', label: `1. Bảng Kanban (${tasks.length})` },
            { key: 'timesheet', label: `2. Rà soát Timesheet (${timesheets.length})` },
            { key: 'kpi', label: `3. Bảng điểm KPI Nhân sự (${members.length})` },
            { key: 'weekly', label: `4. Đánh giá rủi ro Tuần (${projects.length})` },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setSubTab(t.key)}
              className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
                subTab === t.key
                  ? 'bg-[#154734] text-white'
                  : 'border border-[#dfe4e0] bg-white text-[#10231b] hover:bg-[#f5f7f6]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-xl border border-[#dfe4e0] bg-white px-3 py-2 text-xs font-semibold text-[#10231b] outline-none focus:border-[#154734]"
          >
            <option value="ALL">Tất cả dự án</option>
            {projects.map((p) => (
              <option key={p.id} value={String(p.id)}>
                #PRJ-{String(p.id).padStart(3, '0')} · {p.project_name}
              </option>
            ))}
          </select>

          <select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="rounded-xl border border-[#dfe4e0] bg-white px-3 py-2 text-xs font-semibold text-[#10231b] outline-none focus:border-[#154734]"
          >
            <option value="ALL">Tất cả Member</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name} ({m.id})
              </option>
            ))}
          </select>

          <button type="button" onClick={onRefresh} className={btnOutlineSm}>
            Làm mới
          </button>
        </div>
      </div>

      {loading ? (
        <div className={`${cardClass} text-center text-sm text-[#6b7c74]`}>
          Đang tải dữ liệu bảng Kanban, Timesheet &amp; KPI...
        </div>
      ) : (
        <>
          {/* MỤC 1: BẢNG KANBAN 5 CỘT */}
          {subTab === 'kanban' && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
              {KANBAN_COLUMNS.map((col) => {
                const colTasks = tasks.filter((t) => col.match(t.status));
                return (
                  <div
                    key={col.key}
                    className="flex flex-col rounded-2xl border border-[#e4e8e5] bg-[#f8faf8]"
                  >
                    <div
                      className={`flex items-center justify-between rounded-t-2xl border-b px-3.5 py-2.5 text-xs font-extrabold ${col.headerCls}`}
                    >
                      <span>{col.label}</span>
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px]">
                        {colTasks.length}
                      </span>
                    </div>

                    <div className="flex-1 space-y-3 p-3">
                      {colTasks.length === 0 ? (
                        <div className="py-6 text-center text-[11px] text-[#7a8b83]">
                          Trống
                        </div>
                      ) : (
                        colTasks.map((t) => {
                          const isClosed = ['Hoàn thành', 'Đã đóng'].includes(t.status);
                          const isOverdue = !isClosed && t.due_date && t.due_date < today;
                          const prioCls =
                            TASK_PRIORITY_BADGE_MAP[t.priority] || 'bg-slate-100 text-slate-600';
                          const kpiAdj = Number(t.kpi_adjustment || 0);

                          return (
                            <div
                              key={t.id}
                              className={`space-y-2 rounded-xl border bg-white p-3 text-xs shadow-2xs ${
                                t.status === 'Bị chặn'
                                  ? 'border-rose-300'
                                  : isOverdue
                                    ? 'border-amber-300'
                                    : 'border-[#e4e8e5]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <span className="font-mono text-[11px] font-extrabold text-[#154734]">
                                  #TSK-{String(t.id).padStart(3, '0')}
                                </span>
                                <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${prioCls}`}>
                                  {t.priority}
                                </span>
                              </div>

                              <div className="font-bold leading-snug text-[#10231b]">
                                {t.task_name}
                              </div>
                              <div className="text-[11px] text-[#6b7c74]">{t.project_name}</div>

                              {/* Cảnh báo trễ hạn / timer đang chạy / điểm KPI */}
                              <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                                <span
                                  className={`rounded px-1.5 py-0.5 ${
                                    isOverdue
                                      ? 'bg-rose-100 text-rose-700'
                                      : 'bg-[#f1f4f2] text-[#3a4d44]'
                                  }`}
                                >
                                  Hạn: {t.due_date} {isOverdue ? '(Trễ hạn)' : ''}
                                </span>
                                <span className="rounded bg-[#f1f4f2] px-1.5 py-0.5 text-[#154734]">
                                  ⏱ {Number(t.total_hours || 0).toFixed(2)}h
                                  {t.has_active_timer ? ' ●' : ''}
                                </span>
                                {kpiAdj !== 0 && (
                                  <span
                                    className={`rounded px-1.5 py-0.5 ${
                                      kpiAdj > 0
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : 'bg-rose-100 text-rose-700'
                                    }`}
                                  >
                                    KPI: {kpiAdj > 0 ? `+${kpiAdj}` : kpiAdj}
                                  </span>
                                )}
                              </div>

                              {/* Nhân sự chính & Backup */}
                              <div className="space-y-0.5 border-t border-[#eef2ef] pt-2 text-[11px] text-[#4a5d54]">
                                <div>
                                  Chính:{' '}
                                  <strong className="text-[#10231b]">
                                    {t.member_name || t.member_id} ({t.member_id})
                                  </strong>
                                </div>
                                {t.backup_member_id && (
                                  <div>
                                    Backup:{' '}
                                    <strong className="text-purple-700">
                                      {t.backup_member_name || t.backup_member_id} (
                                      {t.backup_member_id})
                                    </strong>
                                  </div>
                                )}
                              </div>

                              {/* Lý do bị chặn từ Member */}
                              {t.status === 'Bị chặn' && t.blocked_reason && (
                                <div className="rounded-lg bg-rose-50 p-2 text-[11px] text-rose-800">
                                  <strong>Nghẽn:</strong> {t.blocked_reason}
                                </div>
                              )}

                              {/* Nút hành động điều phối nhanh của Manager */}
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {!isClosed && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenResolveModal(t)}
                                    className={`flex-1 cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                                      t.status === 'Bị chặn'
                                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                                        : 'border border-[#cfd8d3] bg-white text-[#10231b] hover:bg-[#f5f7f6]'
                                    }`}
                                  >
                                    {t.status === 'Bị chặn' ? 'Tháo gỡ / Backup' : 'Điều động Backup'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onOpenKpiModal(t)}
                                  className="flex-1 cursor-pointer rounded-lg bg-[#154734] px-2 py-1.5 text-[11px] font-bold text-white hover:bg-[#0f3728]"
                                >
                                  Chấm KPI
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* MỤC 2: RÀ SOÁT TIMESHEET TOÀN ĐỘI */}
          {subTab === 'timesheet' && (
            <div className={cardClass}>
              <h4 className="mb-3 text-sm font-extrabold text-[#10231b]">
                Bảng ghi nhận thời gian làm việc thực tế của Member (Timesheets · {timesheets.length})
              </h4>
              {timesheets.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#6b7c74]">
                  Chưa có bản ghi Timesheet nào trong bộ lọc hiện tại.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#e4e8e5]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f7faf8] text-[11px] font-bold text-[#4a5d54]">
                      <tr>
                        <th className="px-3.5 py-2.5">Nhân sự</th>
                        <th className="px-3.5 py-2.5">Dự án &amp; Task</th>
                        <th className="px-3.5 py-2.5">Bắt đầu</th>
                        <th className="px-3.5 py-2.5">Kết thúc</th>
                        <th className="px-3.5 py-2.5 text-right">Giờ công</th>
                        <th className="px-3.5 py-2.5">Ghi chú tiến độ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef2ef]">
                      {timesheets.map((ts) => (
                        <tr key={ts.id}>
                          <td className="px-3.5 py-2.5 font-bold text-[#10231b]">
                            {ts.member_name} ({ts.member_id})
                          </td>
                          <td className="px-3.5 py-2.5">
                            <div className="font-bold text-[#154734]">
                              #TSK-{String(ts.task_id).padStart(3, '0')} · {ts.task_name}
                            </div>
                            <div className="text-[11px] text-[#6b7c74]">{ts.project_name}</div>
                          </td>
                          <td className="px-3.5 py-2.5 text-[#4a5d54]">
                            {new Date(ts.start_time).toLocaleString('vi-VN')}
                          </td>
                          <td className="px-3.5 py-2.5 text-[#4a5d54]">
                            {ts.end_time ? (
                              new Date(ts.end_time).toLocaleString('vi-VN')
                            ) : (
                              <span className="font-bold text-emerald-700">● Đang làm...</span>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-extrabold text-[#154734]">
                            {Number(ts.duration_hours || 0).toFixed(2)}h
                          </td>
                          <td className="px-3.5 py-2.5 text-[#3a4d44]">{ts.work_note || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* MỤC 3: BẢNG ĐIỂM KPI & HIỆU SUẤT NHÂN SỰ */}
          {subTab === 'kpi' && (
            <div className={cardClass}>
              <h4 className="mb-3 text-sm font-extrabold text-[#10231b]">
                Xếp hạng hiệu suất KPI &amp; Công suất thực tế của Member
              </h4>
              <div className="overflow-x-auto rounded-xl border border-[#e4e8e5]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f7faf8] text-[11px] font-bold text-[#4a5d54]">
                    <tr>
                      <th className="px-3.5 py-2.5">Mã NV</th>
                      <th className="px-3.5 py-2.5">Họ và tên</th>
                      <th className="px-3.5 py-2.5 text-center">Đang mở</th>
                      <th className="px-3.5 py-2.5 text-center">Bị chặn</th>
                      <th className="px-3.5 py-2.5 text-center">Hoàn thành</th>
                      <th className="px-3.5 py-2.5 text-center">Hỗ trợ Backup</th>
                      <th className="px-3.5 py-2.5 text-right">Tổng giờ công</th>
                      <th className="px-3.5 py-2.5 text-right">Điểm KPI tổng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2ef]">
                    {members.map((m) => (
                      <tr key={m.id}>
                        <td className="px-3.5 py-3 font-mono font-bold text-[#154734]">{m.id}</td>
                        <td className="px-3.5 py-3">
                          <div className="font-bold text-[#10231b]">{m.full_name}</div>
                          <div className="text-[11px] text-[#6b7c74]">{m.email}</div>
                        </td>
                        <td className="px-3.5 py-3 text-center font-bold">{m.open_tasks}</td>
                        <td className="px-3.5 py-3 text-center font-bold text-rose-700">
                          {m.blocked_tasks}
                        </td>
                        <td className="px-3.5 py-3 text-center font-bold text-emerald-700">
                          {m.done_tasks}
                        </td>
                        <td className="px-3.5 py-3 text-center text-purple-700">
                          {m.backup_tasks}
                        </td>
                        <td className="px-3.5 py-3 text-right font-semibold text-[#10231b]">
                          {Number(m.total_hours || 0).toFixed(2)}h
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${
                              m.kpi_score > 0
                                ? 'bg-emerald-50 text-emerald-700'
                                : m.kpi_score < 0
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {m.kpi_score > 0 ? `+${m.kpi_score}` : m.kpi_score}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MỤC 4: GIÁM SÁT TỔNG KẾT TUẦN (WEEKLY RISK REVIEW) */}
          {subTab === 'weekly' && (
            <div className="space-y-4">
              {projects.length === 0 ? (
                <div className={`${cardClass} py-8 text-center text-xs text-[#6b7c74]`}>
                  Chưa có dự án nào đang triển khai.
                </div>
              ) : (
                projects.map((p) => {
                  const draft =
                    riskDrafts[p.id] !== undefined ? riskDrafts[p.id] : p.risk_assessment || '';

                  return (
                    <div key={p.id} className={`${cardClass} space-y-3`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-bold text-[#154734]">
                            #PRJ-{String(p.id).padStart(3, '0')} · {p.contract_code}
                          </span>
                          <h4 className="text-sm font-extrabold text-[#10231b]">{p.project_name}</h4>
                          <p className="text-xs text-[#6b7c74]">
                            Client: {p.client_name} · Thời gian: {p.start_date} →{' '}
                            {p.end_date || 'Chưa ấn định'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => onSaveWeeklyRisk(p.id, draft)}
                          className={btnPrimarySm}
                        >
                          Lưu báo cáo rủi ro tuần
                        </button>
                      </div>

                      <textarea
                        rows={3}
                        placeholder="Ghi nhận rủi ro tiến độ, chi phí, nguồn lực hoặc điểm nghẽn phụ thuộc Client trong tuần này..."
                        value={draft}
                        onChange={(e) =>
                          setRiskDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2.5 text-xs outline-none focus:border-[#154734]"
                      />
                    </div>
                  );
                })
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}