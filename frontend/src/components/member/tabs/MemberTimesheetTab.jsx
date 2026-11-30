import { useState } from 'react';
import { cardClass, btnPrimarySm, btnOutlineSm } from '../memberConfig';

export default function MemberTimesheetTab({
  timesheets,
  activeTimer,
  submitting,
  onStopTimer,
  onOpenNewTimer,
}) {
  const [stopNote, setStopNote] = useState('');

  return (
    <div className="space-y-5">
      {activeTimer ? (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold text-emerald-800">
                ● PHIÊN GHI GIỜ LÀM VIỆC ĐANG CHẠY
              </div>
              <div className="mt-1 text-sm font-extrabold text-[#10231b]">
                #TSK-{String(activeTimer.task_id).padStart(3, '0')} · {activeTimer.task_name}
              </div>
              <div className="mt-0.5 text-xs text-[#4a5d54]">
                Bắt đầu lúc:{' '}
                <strong>{new Date(activeTimer.start_time).toLocaleString('vi-VN')}</strong>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Ghi chú tiến độ phiên này..."
                value={stopNote}
                onChange={(e) => setStopNote(e.target.value)}
                className="rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#154734]"
              />
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  await onStopTimer(activeTimer.id, stopNote);
                  setStopNote('');
                }}
                className="cursor-pointer rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                ■ Dừng &amp; Lưu giờ
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className={`${cardClass} flex flex-wrap items-center justify-between gap-3`}>
          <div>
            <h4 className="text-sm font-extrabold text-[#10231b]">
              Ghi nhận thời gian làm việc thực tế
            </h4>
            <p className="text-xs text-[#6b7c74]">
              Bạn có thể bật bộ đếm trực tuyến (Start/Stop) hoặc nhập giờ thủ công cho Task đang làm.
            </p>
          </div>
          <button type="button" onClick={() => onOpenNewTimer('')} className={btnPrimarySm}>
            + Bắt đầu ghi giờ / Nhập Timesheet
          </button>
        </div>
      )}

      <div className={cardClass}>
        <h4 className="mb-3 text-sm font-extrabold text-[#10231b]">
          Lịch sử Timesheet của tôi ({timesheets.length})
        </h4>
        {timesheets.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#6b7c74]">
            Chưa có bản ghi Timesheet nào.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#e4e8e5]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f7faf8] text-[11px] font-bold text-[#4a5d54]">
                <tr>
                  <th className="px-3.5 py-2.5">Công việc</th>
                  <th className="px-3.5 py-2.5">Bắt đầu</th>
                  <th className="px-3.5 py-2.5">Kết thúc</th>
                  <th className="px-3.5 py-2.5 text-right">Số giờ</th>
                  <th className="px-3.5 py-2.5">Ghi chú tiến độ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2ef]">
                {timesheets.map((ts) => (
                  <tr key={ts.id}>
                    <td className="px-3.5 py-2.5">
                      <div className="font-bold text-[#10231b]">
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
                        <span className="font-bold text-emerald-700">Đang chạy...</span>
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
    </div>
  );
}