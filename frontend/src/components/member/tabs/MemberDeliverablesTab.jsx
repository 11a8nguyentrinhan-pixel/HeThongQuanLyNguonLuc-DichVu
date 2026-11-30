import { useState } from 'react';
import {
  cardClass,
  btnPrimarySm,
  resolveAttachmentUrl,
  getAttachmentName,
  QA_STATUS_BADGE,
} from '../memberConfig';

export default function MemberDeliverablesTab({
  deliverables,
  submitting,
  onHandoverDeliverable,
}) {
  const [sourceLinks, setSourceLinks] = useState({});

  return (
    <div className={cardClass}>
      <h3 className="mb-3 text-sm font-extrabold text-[#10231b]">
        Lịch sử nộp bài &amp; Kết quả kiểm duyệt QA nội bộ ({deliverables.length})
      </h3>

      {deliverables.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#6b7c74]">
          Bạn chưa nộp kết quả nào. Hãy hoàn thành Task, tự kiểm tra bảo mật (Self-QA) và bấm "Nộp kết quả" ở tab Công việc được giao.
        </p>
      ) : (
        <div className="space-y-3">
          {deliverables.map((d) => {
            const fileHref = resolveAttachmentUrl(d.file_url);
            const badge =
              QA_STATUS_BADGE[d.qa_status] || 'bg-slate-50 text-slate-700 border-slate-200';
            const canHandover =
              ['Đạt', 'Đạt QA'].includes(d.qa_status) && d.task_status !== 'Đã đóng';

            return (
              <div key={d.id} className="space-y-2.5 rounded-xl border border-[#e4e8e5] p-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#154734]">
                        #TSK-{String(d.task_id).padStart(3, '0')}
                      </span>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge}`}>
                        QA: {d.qa_status}
                      </span>
                      {d.security_checked && (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          ✓ Đã tự kiểm tra bảo mật
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-sm font-extrabold text-[#10231b]">{d.task_name}</div>
                    <div className="text-[11px] text-[#6b7c74]">
                      {d.project_name} · Nộp lúc:{' '}
                      <strong>{new Date(d.submitted_at).toLocaleString('vi-VN')}</strong>
                    </div>
                  </div>

                  {fileHref && (
                    <a
                      href={fileHref}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-[#154734] underline"
                    >
                      📎 {getAttachmentName(d.file_url)} ↗
                    </a>
                  )}
                </div>

                {d.manager_comment && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-amber-900">
                    <strong>Nhận xét QA từ Manager ({d.reviewer_name || 'Manager'}): </strong>
                    {d.manager_comment}
                  </div>
                )}

                {d.source_code_url && (
                  <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-900">
                    <strong>Mã nguồn / Tài liệu đã bàn giao: </strong>
                    <a
                      href={resolveAttachmentUrl(d.source_code_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="underline"
                    >
                      {d.source_code_url}
                    </a>
                  </div>
                )}

                {canHandover && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-[#eef2ef] pt-2.5">
                    <input
                      type="text"
                      placeholder="Nhập link Git / thư mục mã nguồn & tài liệu bàn giao..."
                      value={sourceLinks[d.id] || ''}
                      onChange={(e) =>
                        setSourceLinks((prev) => ({ ...prev, [d.id]: e.target.value }))
                      }
                      className="min-w-[260px] flex-1 rounded-lg border border-[#dfe4e0] px-3 py-2 text-xs outline-none focus:border-[#154734]"
                    />
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => onHandoverDeliverable(d.id, sourceLinks[d.id] || '')}
                      className={btnPrimarySm}
                    >
                      Bàn giao mã nguồn &amp; Đóng Task
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}