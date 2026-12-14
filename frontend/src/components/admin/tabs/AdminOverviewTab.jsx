import { cardClass, btnOutlineSm, formatCurrency } from '../adminConfig';

export default function AdminOverviewTab({
  setActiveTab,
  overviewStats,
  integrations = [],
}) {
  const staffCount = overviewStats?.staff_count ?? 0;
  const clientCount = overviewStats?.client_count ?? 0;
  const pendingReconcile = overviewStats?.pending_reconcile_count ?? 0;
  const backupCount = overviewStats?.backup_count ?? 0;
  const latestBackupAt = overviewStats?.latest_backup_at;

  const pendingPayments = overviewStats?.pendingPayments || [];
  const pendingInvites = overviewStats?.pendingInvites || [];
  const recentIncidents = overviewStats?.recentIncidents || [];
  const totalActions = pendingPayments.length + pendingInvites.length + recentIncidents.length;

  return (
    <>
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#e4e8e5] bg-white p-5">
          <span className="text-xs text-[#64746d]">Nhân sự nội bộ</span>
          <h3 className="my-2 text-3xl font-extrabold text-[#10231b]">{staffCount}</h3>
          <small className="text-xs text-[#7c8c85]">Manager &amp; Member do Admin quản lý</small>
        </div>
        <div className="rounded-2xl border border-[#e4e8e5] bg-white p-5">
          <span className="text-xs text-[#64746d]">Khách hàng (Client)</span>
          <h3 className="my-2 text-3xl font-extrabold text-[#10231b]">{clientCount}</h3>
          <small className="text-xs text-[#7c8c85]">Đăng ký công khai · Role Client</small>
        </div>
        <div className="rounded-2xl border border-[#e4e8e5] bg-white p-5">
          <span className="text-xs text-[#64746d]">Chờ đối soát thanh toán</span>
          <h3 className="my-2 text-3xl font-extrabold text-[#10231b]">{pendingReconcile}</h3>
          <small className="text-xs font-semibold text-amber-700">
            Cần xác nhận khớp sao kê để kích hoạt dự án
          </small>
        </div>
        <div className="rounded-2xl border border-[#e4e8e5] bg-white p-5">
          <span className="text-xs text-[#64746d]">Bản sao lưu (Backup)</span>
          <h3 className="my-2 text-3xl font-extrabold text-[#10231b]">{backupCount}</h3>
          <small className="text-xs font-semibold text-emerald-700">
            {latestBackupAt
              ? `Gần nhất: ${new Date(latestBackupAt).toLocaleString('vi-VN')}`
              : 'Chưa tạo bản sao lưu nào'}
          </small>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className={cardClass}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-bold">Việc quản trị cần xử lý ngay</h3>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
              {totalActions} mục
            </span>
          </div>

          {totalActions === 0 ? (
            <p className="py-6 text-center text-xs text-[#6b7c74]">
              Hệ thống ổn định, hiện không có giao dịch chờ đối soát, lời mời tồn đọng hay sự cố mới.
            </p>
          ) : (
            <div className="divide-y divide-[#eef1ef]">
              {pendingPayments.map((p) => (
                <div key={`pay-${p.id}`} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <strong className="block text-sm">
                      Đối soát Đợt {p.payment_turn} · {p.contract_code}
                    </strong>
                    <p className="mt-0.5 text-xs text-[#64746d]">
                      {formatCurrency(p.amount)} · Trạng thái: {p.status}
                    </p>
                  </div>
                  <button className={btnOutlineSm} onClick={() => setActiveTab('reconcile')}>
                    Đối soát
                  </button>
                </div>
              ))}

              {pendingInvites.map((inv) => (
                <div key={`inv-${inv.id}`} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <strong className="block text-sm">
                      Lời mời nhân sự chưa kích hoạt ({inv.role})
                    </strong>
                    <p className="mt-0.5 text-xs text-[#64746d]">
                      {inv.full_name} ({inv.email})
                    </p>
                  </div>
                  <button className={btnOutlineSm} onClick={() => setActiveTab('accounts')}>
                    Kiểm tra
                  </button>
                </div>
              ))}

              {recentIncidents.map((inc) => (
                <div key={`inc-${inc.id}`} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <strong className="block truncate text-sm text-rose-800">
                      {inc.action_detail}
                    </strong>
                    <p className="mt-0.5 text-xs text-[#64746d]">
                      IP {inc.ip_address || '127.0.0.1'} ·{' '}
                      {new Date(inc.created_at).toLocaleString('vi-VN')}
                    </p>
                  </div>
                  <button className={btnOutlineSm} onClick={() => setActiveTab('logs')}>
                    Rà soát
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={cardClass}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-bold">Trạng thái tích hợp API</h3>
            <button className={btnOutlineSm} onClick={() => setActiveTab('reconcile')}>
              Cấu hình
            </button>
          </div>
          <div className="divide-y divide-[#eef1ef]">
            {integrations.map((item) => (
              <div key={item.provider_key} className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  <strong className="block text-sm">{item.provider_name}</strong>
                  <p className="mt-0.5 text-xs text-[#64746d]">
                    {item.category} · {item.environment}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    item.status === 'Đang kết nối'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}