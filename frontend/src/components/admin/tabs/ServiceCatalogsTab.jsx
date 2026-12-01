import {
  cardClass,
  btnPrimarySm,
  btnOutlineSm,
  formatCurrency,
  resolveTemplateUrl,
  getTemplateDisplayName,
  CATALOG_STATUS_BADGE_MAP,
} from '../adminConfig';

export default function ServiceCatalogsTab({
  catalogs,
  stats,
  loading,
  submitting,
  statusFilter,
  setStatusFilter,
  searchTerm,
  setSearchTerm,
  onOpenCreate,
  onOpenEdit,
  onToggleStatus,
  onRefresh,
}) {
  return (
    <div className="space-y-5">
      {/* Thẻ tóm tắt danh mục */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Tổng gói dịch vụ gốc</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#10231b]">{stats.total}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Đồng bộ thời gian thực lên Client Portal
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Đang mở bán (Client thấy)</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#154734]">{stats.active}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Tự động chốt snapshot_price khi Client đặt mua
          </div>
        </div>
        <div className={cardClass}>
          <div className="text-xs font-semibold text-[#6b7c74]">Ẩn / Ngưng cung cấp</div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-600">{stats.hidden}</div>
          <div className="mt-1 text-[11px] text-[#6b7c74]">
            Bảo toàn lịch sử đơn cũ, không xóa cứng dữ liệu
          </div>
        </div>
      </div>

      {/* Bảng danh mục chính */}
      <div className={cardClass}>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-[#10231b]">
              Danh mục gói dịch vụ chuẩn (service_catalogs)
            </h3>
            <p className="mt-0.5 text-xs text-[#6b7c74]">
              Ẩn hoặc đổi giá gói dịch vụ vẫn giữ nguyên snapshot_price cho các yêu cầu Client đã đặt trước đó.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onRefresh} className={btnOutlineSm}>
              Làm mới
            </button>
            <button type="button" onClick={onOpenCreate} className={btnPrimarySm}>
              + Thêm gói dịch vụ
            </button>
          </div>
        </div>

        {/* Bộ lọc trạng thái & tìm kiếm */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'ALL', label: `Tất cả (${stats.total})` },
              { key: 'ACTIVE', label: `Đang hoạt động (${stats.active})` },
              { key: 'HIDDEN', label: `Ẩn / Ngưng cung cấp (${stats.hidden})` },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  statusFilter === f.key
                    ? 'bg-[#154734] text-white'
                    : 'border border-[#dfe4e0] bg-[#f8faf8] text-[#10231b] hover:bg-[#eef2ef]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            placeholder="Tìm tên gói, phạm vi hoặc tệp mẫu..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-xl border border-[#dfe4e0] px-3.5 py-2 text-xs outline-none focus:border-[#154734] sm:w-64"
          />
        </div>

        {/* Bảng dữ liệu thật từ SQL Server */}
        {loading ? (
          <div className="py-10 text-center text-xs text-[#6b7c74]">
            Đang tải danh mục dịch vụ &amp; mẫu hợp đồng...
          </div>
        ) : catalogs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#cfd8d3] py-10 text-center text-xs text-[#6b7c74]">
            Chưa có gói dịch vụ nào khớp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#e4e8e5]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f7faf8] text-[11px] font-bold uppercase text-[#6b7c74]">
                <tr>
                  <th className="px-4 py-3">Tên gói dịch vụ &amp; Phạm vi chuẩn</th>
                  <th className="px-4 py-3 text-right">Biểu phí chuẩn</th>
                  <th className="px-4 py-3">Mẫu hợp đồng đi kèm</th>
                  <th className="px-4 py-3 text-center">Đơn đã đặt</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2ef]">
                {catalogs.map((cat) => {
                  const isActive = ['Đang hoạt động', 'Active'].includes(cat.status);
                  const badgeCls =
                    CATALOG_STATUS_BADGE_MAP[cat.status] ||
                    'bg-slate-100 text-slate-600 border-slate-200';
                  const fileHref = resolveTemplateUrl(cat.contract_template);

                  return (
                    <tr key={cat.id} className="hover:bg-[#fafcfa]">
                      <td className="max-w-sm px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#154734]">
                            #CAT-{String(cat.id).padStart(3, '0')}
                          </span>
                          <span className="font-extrabold text-[#10231b]">{cat.service_name}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#6b7c74]">
                          {cat.description}
                        </p>
                        {cat.updated_at && (
                          <p className="mt-1 text-[10px] text-[#7c8c84]">
                            Cập nhật: {new Date(cat.updated_at).toLocaleString('vi-VN')}
                            {cat.updated_by_name ? ` bởi ${cat.updated_by_name}` : ''}
                          </p>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-extrabold text-[#154734]">
                        {formatCurrency(cat.base_price)}
                      </td>

                      <td className="px-4 py-3.5">
                        {fileHref ? (
                          <a
                            href={fileHref}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-[#154734] underline"
                          >
                            📎 {getTemplateDisplayName(cat.contract_template)} ↗
                          </a>
                        ) : (
                          <span className="font-medium text-[#3a4d44]">
                            📄 {getTemplateDisplayName(cat.contract_template)}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-center">
                        <span className="rounded-md bg-[#f1f4f2] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1d332a]">
                          {cat.request_count || 0} đơn
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${badgeCls}`}
                        >
                          {cat.status}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => onOpenEdit(cat)}
                            className={btnOutlineSm}
                          >
                            Chỉnh sửa
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => onToggleStatus(cat)}
                            className={
                              isActive
                                ? 'cursor-pointer rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50'
                                : 'cursor-pointer rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50'
                            }
                          >
                            {isActive ? 'Ẩn gói' : 'Mở bán lại'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}