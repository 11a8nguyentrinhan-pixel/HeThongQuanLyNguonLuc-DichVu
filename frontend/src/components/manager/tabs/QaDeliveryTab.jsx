import { useState } from 'react';
import {
  cardClass,
  btnPrimarySm,
  btnOutlineSm,
  formatCurrency,
  resolveAttachmentUrl,
  getAttachmentName,
  QA_STATUS_BADGE_MAP,
  FEEDBACK_STATUS_BADGE_MAP,
  PROJECT_STATUS_BADGE_MAP,
} from '../managerConfig';

const QA_FILTERS = ['ALL', 'Chờ duyệt', 'Đạt', 'Trả lại sửa'];

export default function QaDeliveryTab({
  deliverables,
  feedbacks,
  projects,
  stats,
  qaFilter,
  setQaFilter,
  loading,
  submitting,
  onOpenReviewModal,
  onHandleFeedback,
  onOpenCloseProject,
  onRefresh,
}) {
  const [subTab, setSubTab] = useState('qa'); // qa | feedbacks | close

  return (
    <div className="space-y-5">
      {/* 4 thẻ chỉ số QA & Bàn giao */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Sản phẩm chờ duyệt QA</div>
          <div className="mt-1.5 text-2xl font-extrabold text-amber-700">{stats.pendingQa}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Tổng cộng {stats.totalDeliverables} lượt Member đã nộp
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Đã duyệt Đạt QA nội bộ</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#154734]">{stats.passedQa}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Trả lại Member sửa: {stats.rejectedQa} lượt
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Phản hồi Client chờ xử lý</div>
          <div className="mt-1.5 text-2xl font-extrabold text-sky-700">{stats.openFeedbacks}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Phân loại sửa miễn phí (tối đa 3 lần) hoặc phụ lục
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Dự án đã đóng hoàn tất</div>
          <div className="mt-1.5 text-2xl font-extrabold text-emerald-700">
            {stats.closedProjects}/{projects.length}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Đóng khi 0 Task mở, đạt QA &amp; hết công nợ
          </div>
        </div>
      </div>

      {/* Thanh chuyển 3 phân mục */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'qa', label: `1. Kiểm duyệt QA nội bộ (${stats.totalDeliverables})` },
            { key: 'feedbacks', label: `2. Phản hồi & Phát sinh Client (${feedbacks.length})` },
            { key: 'close', label: `3. Nghiệm thu & Đóng dự án (${projects.length})` },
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

        <button type="button" onClick={onRefresh} className={btnOutlineSm}>
          Làm mới
        </button>
      </div>

      {loading ? (
        <div className={`${cardClass} text-center text-sm text-[#6b7c74]`}>
          Đang tải danh sách kiểm duyệt QA &amp; bàn giao...
        </div>
      ) : (
        <>
          {/* MỤC 1: KIỂM DUYỆT QA NỘI BỘ */}
          {subTab === 'qa' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {QA_FILTERS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setQaFilter(st)}
                    className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      qaFilter === st
                        ? 'bg-[#154734] text-white'
                        : 'border border-[#dfe4e0] bg-white text-[#10231b] hover:bg-[#f5f7f6]'
                    }`}
                  >
                    {st === 'ALL' ? 'Tất cả' : st}
                  </button>
                ))}
              </div>

              {deliverables.length === 0 ? (
                <div className={`${cardClass} py-10 text-center text-xs text-[#6b7c74]`}>
                  Chưa có sản phẩm bàn giao nào từ Member ở bộ lọc này.
                </div>
              ) : (
                <div className="space-y-3">
                  {deliverables.map((d) => {
                    const badge =
                      QA_STATUS_BADGE_MAP[d.qa_status] ||
                      'bg-slate-50 text-slate-700 border-slate-200';
                    const fileHref = resolveAttachmentUrl(d.file_url);
                    const sourceHref = resolveAttachmentUrl(d.source_code_url);

                    return (
                      <div key={d.id} className={`${cardClass} space-y-3`}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-extrabold text-[#154734]">
                                #DLV-{String(d.id).padStart(3, '0')} · #TSK-
                                {String(d.task_id).padStart(3, '0')}
                              </span>
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge}`}
                              >
                                QA: {d.qa_status}
                              </span>
                              <span className="rounded-md bg-[#f1f4f2] px-2 py-0.5 text-[11px] font-semibold text-[#1d332a]">
                                Trạng thái Task: {d.task_status}
                              </span>
                              {d.security_checked && (
                                <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                  ✓ Member đã tự kiểm tra bảo mật (Self-QA)
                                </span>
                              )}
                            </div>

                            <h4 className="mt-1.5 text-sm font-extrabold text-[#10231b]">
                              {d.task_name}
                            </h4>
                            <p className="mt-0.5 text-xs text-[#6b7c74]">
                              Dự án: <strong className="text-[#10231b]">{d.project_name}</strong> (
                              {d.contract_code}) · Nhân sự nộp:{' '}
                              <strong className="text-[#10231b]">
                                {d.member_name || d.member_id} ({d.member_id})
                              </strong>{' '}
                              · Nộp lúc:{' '}
                              <strong>{new Date(d.submitted_at).toLocaleString('vi-VN')}</strong>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {d.qa_status === 'Chờ duyệt' && (
                              <button
                                type="button"
                                onClick={() => onOpenReviewModal(d)}
                                className={btnPrimarySm}
                              >
                                Kiểm duyệt QA ngay
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#f8faf8] p-3 text-xs md:grid-cols-2">
                          <div>
                            <div className="mb-1 font-bold text-[#10231b]">
                              Tiêu chí nghiệm thu cần đối chiếu:
                            </div>
                            <p className="whitespace-pre-line text-[#3a4d44]">{d.task_criteria}</p>
                          </div>
                          <div className="space-y-1.5">
                            <div className="font-bold text-[#10231b]">
                              Tệp / Liên kết sản phẩm Member gửi lên:
                            </div>
                            {fileHref ? (
                              <a
                                href={fileHref}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-block font-bold text-[#154734] underline"
                              >
                                📎 {getAttachmentName(d.file_url)} ↗
                              </a>
                            ) : (
                              <span className="text-[#6b7c74]">Không có liên kết</span>
                            )}

                            {sourceHref && (
                              <div className="pt-1 text-emerald-800">
                                <strong>Mã nguồn bàn giao cuối: </strong>
                                <a
                                  href={sourceHref}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="underline"
                                >
                                  {d.source_code_url} ↗
                                </a>
                              </div>
                            )}
                          </div>
                        </div>

                        {d.manager_comment && (
                          <div
                            className={`rounded-xl p-3 text-xs ${
                              ['Trả lại sửa', 'Chưa đạt'].includes(d.qa_status)
                                ? 'border border-rose-200 bg-rose-50 text-rose-800'
                                : 'border border-emerald-200 bg-emerald-50 text-emerald-900'
                            }`}
                          >
                            <strong>
                              Nhận xét QA ({d.reviewer_name || 'Manager'}):{' '}
                            </strong>
                            {d.manager_comment}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* MỤC 2: PHẢN HỒI & YÊU CẦU PHÁT SINH TỪ CLIENT */}
          {subTab === 'feedbacks' && (
            <div className="space-y-3">
              {feedbacks.length === 0 ? (
                <div className={`${cardClass} py-10 text-center text-xs text-[#6b7c74]`}>
                  Chưa có phản hồi kiểm thử UAT hay yêu cầu phát sinh nào từ Client.
                </div>
              ) : (
                feedbacks.map((fb) => {
                  const badge =
                    FEEDBACK_STATUS_BADGE_MAP[fb.status] ||
                    'bg-slate-50 text-slate-700 border-slate-200';
                  const isOverLimit = Number(fb.revision_count) > Number(fb.max_free_revisions);

                  return (
                    <div key={fb.id} className={`${cardClass} space-y-3 text-xs`}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-extrabold text-[#154734]">
                              #FB-{String(fb.id).padStart(3, '0')}
                            </span>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge}`}
                            >
                              {fb.status}
                            </span>
                            <span className="rounded-md bg-[#f1f4f2] px-2 py-0.5 text-[11px] font-bold text-[#1d332a]">
                              {fb.feedback_type}
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                isOverLimit
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              Lần chỉnh sửa: {fb.revision_count}/{fb.max_free_revisions} miễn phí
                            </span>
                          </div>
                          <h4 className="mt-1.5 text-sm font-extrabold text-[#10231b]">
                            {fb.project_name} · #TSK-{String(fb.task_id).padStart(3, '0')}{' '}
                            {fb.task_name}
                          </h4>
                          <p className="mt-0.5 text-[#6b7c74]">
                            Client: <strong>{fb.client_name}</strong> · Gửi lúc:{' '}
                            <strong>{new Date(fb.created_at).toLocaleString('vi-VN')}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#f8faf8] p-3 text-[#3a4d44]">
                        <strong>Nội dung phản hồi: </strong>
                        {fb.content}
                      </div>

                      {fb.status !== 'Hoàn tất' && (
                        <div className="flex flex-wrap justify-end gap-2 border-t border-[#eef2ef] pt-2.5">
                          {!isOverLimit && (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => onHandleFeedback(fb.id, 'reopen_free')}
                              className={btnOutlineSm}
                            >
                              Mở lại Task sửa miễn phí
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => onHandleFeedback(fb.id, 'require_subquote')}
                            className="cursor-pointer rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-bold text-purple-700 hover:bg-purple-100"
                          >
                            Phát sinh ngoài phạm vi (Chờ phụ lục)
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => onHandleFeedback(fb.id, 'complete')}
                            className={btnPrimarySm}
                          >
                            Đánh dấu Hoàn tất
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* MỤC 3: ĐỐI SOÁT ĐIỀU KIỆN & ĐÓNG DỰ ÁN */}
          {subTab === 'close' && (
            <div className="space-y-4">
              {projects.length === 0 ? (
                <div className={`${cardClass} py-10 text-center text-xs text-[#6b7c74]`}>
                  Chưa có dự án nào trên hệ thống.
                </div>
              ) : (
                projects.map((p) => {
                  const badge =
                    PROJECT_STATUS_BADGE_MAP[p.status] ||
                    'bg-slate-50 text-slate-700 border-slate-200';
                  const tasksOk = Number(p.total_tasks) > 0 && Number(p.open_tasks) === 0;
                  const qaOk = Number(p.pending_qa_count) === 0;
                  const debtOk = Number(p.unpaid_payments) === 0;
                  const canClose = p.status !== 'Đã đóng' && tasksOk && qaOk && debtOk;

                  return (
                    <div key={p.id} className={`${cardClass} space-y-3 text-xs`}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-extrabold text-[#154734]">
                              #PRJ-{String(p.id).padStart(3, '0')} · {p.contract_code}
                            </span>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge}`}
                            >
                              {p.status}
                            </span>
                          </div>
                          <h4 className="mt-1 text-sm font-extrabold text-[#10231b]">
                            {p.project_name}
                          </h4>
                          <p className="mt-0.5 text-[#6b7c74]">
                            Client: <strong>{p.client_name}</strong> · Giá trị HĐ:{' '}
                            <strong className="text-[#154734]">
                              {formatCurrency(p.total_value)}
                            </strong>{' '}
                            · Bắt đầu: {p.start_date}
                            {p.end_date ? ` · Kết thúc: ${p.end_date}` : ''}
                          </p>
                        </div>

                        {p.status !== 'Đã đóng' && (
                          <button
                            type="button"
                            disabled={!canClose}
                            onClick={() => onOpenCloseProject(p)}
                            className={btnPrimarySm}
                          >
                            {canClose ? 'Tổng kết & Đóng dự án' : 'Chưa đủ điều kiện đóng'}
                          </button>
                        )}
                      </div>

                      {/* Checklist 3 điều kiện tiên quyết trước khi đóng dự án */}
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <div
                          className={`rounded-xl border p-3 ${
                            tasksOk
                              ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                              : 'border-amber-200 bg-amber-50/60 text-amber-900'
                          }`}
                        >
                          <div className="font-bold">
                            {tasksOk ? '✓' : '○'} 1. Toàn bộ Task đã hoàn tất
                          </div>
                          <div className="mt-0.5 text-[11px]">
                            Hoàn tất: {p.done_tasks}/{p.total_tasks} · Đang mở: {p.open_tasks}
                          </div>
                        </div>

                        <div
                          className={`rounded-xl border p-3 ${
                            qaOk
                              ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                              : 'border-amber-200 bg-amber-50/60 text-amber-900'
                          }`}
                        >
                          <div className="font-bold">
                            {qaOk ? '✓' : '○'} 2. Kiểm duyệt QA nội bộ
                          </div>
                          <div className="mt-0.5 text-[11px]">
                            Đạt QA: {p.approved_qa_count} · Chờ duyệt: {p.pending_qa_count}
                          </div>
                        </div>

                        <div
                          className={`rounded-xl border p-3 ${
                            debtOk
                              ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                              : 'border-rose-200 bg-rose-50/60 text-rose-900'
                          }`}
                        >
                          <div className="font-bold">
                            {debtOk ? '✓' : '✕'} 3. Đối soát công nợ thanh toán
                          </div>
                          <div className="mt-0.5 text-[11px]">
                            Đã thanh toán: {p.paid_turns}/{p.payment_stages} đợt · Đang nợ:{' '}
                            {p.unpaid_payments}
                          </div>
                        </div>
                      </div>

                      {p.lessons_learned && (
                        <div className="rounded-xl bg-[#f8faf8] p-3 text-[#3a4d44]">
                          <strong>Bài học kinh nghiệm &amp; Tổng kết đóng dự án: </strong>
                          <p className="mt-1 whitespace-pre-line">{p.lessons_learned}</p>
                        </div>
                      )}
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