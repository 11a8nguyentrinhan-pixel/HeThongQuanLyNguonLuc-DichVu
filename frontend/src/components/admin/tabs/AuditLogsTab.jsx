import { useState } from 'react';
import { cardClass, btnPrimarySm, btnOutlineSm, resolveTemplateUrl } from '../adminConfig';

const LOG_CATEGORIES = ['ALL', 'Audit Trail', 'Cấu hình API', 'Backup', 'Sự cố'];

export default function AuditLogsTab({
  auditLogs = [],
  staffList = [],
  submitting = false,
  fetchAuditLogs,
  onCreateBackup,
  onRestoreBackup,
  onReportIncident,
}) {
  const [subTab, setSubTab] = useState('logs'); // 'logs' | 'backup' | 'incidents'
  const [catFilter, setCatFilter] = useState('ALL');
  const [backupNote, setBackupNote] = useState('');

  const [incidentForm, setIncidentForm] = useState({
    title: '',
    severity: 'Cao',
    detail: '',
    suspect_user_id: '',
    lock_suspect: false,
  });

  const filteredLogs =
    catFilter === 'ALL' ? auditLogs : auditLogs.filter((l) => l.log_category === catFilter);
  const backupLogs = auditLogs.filter((l) => l.log_category === 'Backup' && l.backup_file_url);
  const incidentLogs = auditLogs.filter((l) => l.log_category === 'Sự cố');

  const submitBackup = async (e) => {
    e.preventDefault();
    const ok = await onCreateBackup?.(backupNote);
    if (ok) setBackupNote('');
  };

  const submitIncident = async (e) => {
    e.preventDefault();
    const ok = await onReportIncident?.(incidentForm);
    if (ok) {
      setIncidentForm({
        title: '',
        severity: 'Cao',
        detail: '',
        suspect_user_id: '',
        lock_suspect: false,
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Thanh chuyển 3 phân mục */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'logs', label: `1. Nhật ký kiểm toán (${auditLogs.length})` },
            { key: 'backup', label: `2. Sao lưu & Phục hồi (${backupLogs.length})` },
            { key: 'incidents', label: `3. Biên bản sự cố (${incidentLogs.length})` },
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
        <button type="button" className={btnOutlineSm} onClick={() => fetchAuditLogs?.('ALL')}>
          Tải lại nhật ký
        </button>
      </div>

      {/* MỤC 1: NHẬT KÝ KIỂM TOÁN */}
      {subTab === 'logs' && (
        <div className={cardClass}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Nhật ký kiểm toán (dbo.system_logs)</h3>
              <p className="mt-0.5 text-xs text-[#6b7c74]">
                Lưu vết toàn bộ thao tác phân quyền, khóa/khôi phục tài khoản, đối soát, sao lưu và sự cố.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {LOG_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition ${
                    catFilter === c
                      ? 'bg-[#154734] text-white'
                      : 'border border-[#dfe4e0] bg-[#f8faf8] text-[#10231b]'
                  }`}
                >
                  {c === 'ALL' ? 'Tất cả' : c}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#eef1ef]">
            {filteredLogs.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6b7c74]">
                Chưa có bản ghi nhật ký nào thuộc nhóm này.
              </p>
            ) : (
              filteredLogs.map((log) => {
                const dlUrl = resolveTemplateUrl(log.backup_file_url);
                return (
                  <div key={log.id} className="flex items-start justify-between gap-4 py-3.5">
                    <div className="min-w-0 flex-1">
                      <strong className="block break-words text-sm text-[#10231b]">
                        {log.action_detail}
                      </strong>
                      <p className="mt-1 text-xs text-[#64746d]">
                        {log.actor_name ? `Thực hiện: ${log.actor_name} · ` : ''}
                        IP: {log.ip_address || '127.0.0.1'} · Thời gian:{' '}
                        {new Date(log.created_at).toLocaleString('vi-VN')}
                      </p>
                      {dlUrl && (
                        <a
                          href={dlUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-block text-xs font-bold text-[#154734] underline"
                        >
                          ⬇ Tải tệp sao lưu ↗
                        </a>
                      )}
                    </div>
                    <span className="shrink-0 rounded-full bg-[#eef6f2] px-2.5 py-1 text-xs font-semibold text-[#154734]">
                      {log.log_category}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* MỤC 2: SAO LƯU & PHỤC HỒI (BACKUP) */}
      {subTab === 'backup' && (
        <div className="space-y-4">
          <form onSubmit={submitBackup} className={`${cardClass} space-y-3`}>
            <h3 className="text-base font-bold text-[#10231b]">Tạo bản sao lưu dữ liệu (Backup)</h3>
            <p className="text-xs text-[#6b7c74]">
              Xuất bản sao lưu toàn bộ các bảng nghiệp vụ thành tệp JSON lưu trữ trên máy chủ và ghi nhận vào <code>system_logs</code>.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                placeholder="Ghi chú bản sao lưu (VD: Backup trước khi cập nhật biểu phí...)"
                value={backupNote}
                onChange={(e) => setBackupNote(e.target.value)}
                className="min-w-[240px] flex-1 rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734]"
              />
              <button type="submit" disabled={submitting} className={btnPrimarySm}>
                {submitting ? 'Đang sao lưu...' : '+ Tạo bản Backup ngay'}
              </button>
            </div>
          </form>

          <div className={cardClass}>
            <h4 className="mb-3 text-sm font-extrabold text-[#10231b]">
              Danh sách các bản sao lưu đã tạo ({backupLogs.length})
            </h4>
            {backupLogs.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6b7c74]">
                Chưa có bản sao lưu nào. Nhấn nút "Tạo bản Backup ngay" ở trên để khởi tạo.
              </p>
            ) : (
              <div className="divide-y divide-[#eef1ef]">
                {backupLogs.map((b) => {
                  const dlUrl = resolveTemplateUrl(b.backup_file_url);
                  return (
                    <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                      <div>
                        <div className="font-bold text-[#10231b]">{b.action_detail}</div>
                        <div className="mt-0.5 text-[11px] text-[#6b7c74]">
                          {new Date(b.created_at).toLocaleString('vi-VN')} · File: {b.backup_file_url}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {dlUrl && (
                          <a href={dlUrl} target="_blank" rel="noreferrer" className={btnOutlineSm}>
                            Tải JSON
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => onRestoreBackup?.(b.id, 'Phục hồi từ Admin Console')}
                          className={btnPrimarySm}
                        >
                          Phục hồi bản này
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MỤC 3: BIÊN BẢN SỰ CỐ & KHÓA KHẨN CẤP */}
      {subTab === 'incidents' && (
        <div className="space-y-4">
          <form onSubmit={submitIncident} className={`${cardClass} space-y-3 text-xs`}>
            <h3 className="text-base font-bold text-[#10231b]">
              Ghi nhận biên bản sự cố &amp; Xử lý rủi ro truy cập
            </h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="md:col-span-2">
                <label className="mb-1 block font-bold text-[#1d332a]">Tiêu đề sự cố *</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Phát hiện đăng nhập bất thường / Lỗi gián đoạn cổng thanh toán"
                  value={incidentForm.title}
                  onChange={(e) => setIncidentForm({ ...incidentForm, title: e.target.value })}
                  className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 outline-none focus:border-[#154734]"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#1d332a]">Mức độ nghiêm trọng</label>
                <select
                  value={incidentForm.severity}
                  onChange={(e) => setIncidentForm({ ...incidentForm, severity: e.target.value })}
                  className="w-full rounded-xl border border-[#dfe4e0] bg-white px-3 py-2 outline-none focus:border-[#154734]"
                >
                  <option value="Thấp">Thấp</option>
                  <option value="Trung bình">Trung bình</option>
                  <option value="Cao">Cao</option>
                  <option value="Khẩn cấp">Khẩn cấp</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#1d332a]">
                Nội dung sự cố &amp; phương án xử lý *
              </label>
              <textarea
                rows={3}
                required
                placeholder="Mô tả dấu hiệu sự cố, phạm vi ảnh hưởng và biện pháp khắc phục..."
                value={incidentForm.detail}
                onChange={(e) => setIncidentForm({ ...incidentForm, detail: e.target.value })}
                className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 outline-none focus:border-[#154734]"
              />
            </div>

            <div className="grid grid-cols-1 items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/60 p-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block font-bold text-rose-900">
                  Tài khoản nghi vấn liên quan (Tùy chọn)
                </label>
                <select
                  value={incidentForm.suspect_user_id}
                  onChange={(e) =>
                    setIncidentForm({ ...incidentForm, suspect_user_id: e.target.value })
                  }
                  className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 outline-none"
                >
                  <option value="">-- Không chọn --</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.id} · {s.role} · {s.status})
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex cursor-pointer items-center gap-2 pt-4 font-bold text-rose-800">
                <input
                  type="checkbox"
                  checked={incidentForm.lock_suspect}
                  onChange={(e) =>
                    setIncidentForm({ ...incidentForm, lock_suspect: e.target.checked })
                  }
                />
                Khóa khẩn cấp tài khoản này &amp; thu hồi phiên đăng nhập ngay
              </label>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={submitting} className={btnPrimarySm}>
                {submitting ? 'Đang lưu...' : 'Lưu biên bản sự cố'}
              </button>
            </div>
          </form>

          <div className={cardClass}>
            <h4 className="mb-3 text-sm font-extrabold text-[#10231b]">
              Lịch sử biên bản sự cố ({incidentLogs.length})
            </h4>
            {incidentLogs.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6b7c74]">
                Hệ thống ổn định, chưa có biên bản sự cố nào được ghi nhận.
              </p>
            ) : (
              <div className="divide-y divide-[#eef1ef]">
                {incidentLogs.map((inc) => (
                  <div key={inc.id} className="py-3 text-xs">
                    <div className="font-bold text-rose-800">{inc.action_detail}</div>
                    <div className="mt-0.5 text-[11px] text-[#6b7c74]">
                      IP: {inc.ip_address || '127.0.0.1'} ·{' '}
                      {new Date(inc.created_at).toLocaleString('vi-VN')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}