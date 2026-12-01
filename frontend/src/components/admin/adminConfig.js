export const cardClass =
  'rounded-2xl border border-[#e4e8e5] bg-white p-6 shadow-2xs';

export const btnPrimarySm =
  'cursor-pointer rounded-lg bg-[#154734] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0f3728] disabled:cursor-not-allowed disabled:opacity-50';

export const btnOutlineSm =
  'cursor-pointer rounded-lg border border-[#cfd8d3] bg-white px-3.5 py-2 text-xs font-semibold text-[#10231b] transition hover:bg-[#f5f7f6]';

export const getAdminMenu = ({ 
  staffCount = 0, 
  catalogCount = 0 ,
  reconcileCount = 0,
} = {}) => [
  { key: 'overview', label: 'Tổng quan hệ thống' },
  { key: 'accounts', label: 'Tài khoản & Phân quyền', badge: staffCount || null },
  { key: 'catalogs', label: 'Danh mục & Mẫu hợp đồng', badge: catalogCount || null },
  { key: 'reconcile', label: 'Tích hợp API & Đối soát', badge: reconcileCount || null },
  { key: 'logs', label: 'Nhật ký, Backup & Sự cố' },
];

export const TAB_META = {
  overview: {
    breadcrumb: 'Tổng quan hệ thống',
    tag: 'TRUNG TÂM QUẢN TRỊ · NORI',
    title: 'Tổng quan hệ thống',
    desc: 'Giám sát vòng đời tài khoản nội bộ, đối soát thanh toán độc lập và an toàn hệ thống.',
  },
  accounts: {
    breadcrumb: 'Tài khoản & Phân quyền',
    tag: 'QUẢN LÝ RBAC & VÒNG ĐỜI TÀI KHOẢN',
    title: 'Tài khoản nhân sự & Phân quyền',
    desc: 'Mời Manager/Member, cập nhật Role (kiểm tra xung đột quyền), khóa hoặc khôi phục tài khoản.',
  },
  catalogs: {
    breadcrumb: 'Danh mục & Mẫu hợp đồng',
    tag: 'CẤU HÌNH NỀN TẢNG · SERVICE_CATALOGS',
    title: 'Danh mục gói dịch vụ & Biểu phí',
    desc: 'Cập nhật bảng giá chuẩn luôn giữ nguyên giá cũ (snapshot_price) cho các yêu cầu đã đặt trước đó.',
  },
  reconcile: {
    breadcrumb: 'Tích hợp API & Đối soát',
    tag: 'PHÂN TÁCH TRÁCH NHIỆM TÀI CHÍNH',
    title: 'Đối soát thanh toán & Tích hợp bên thứ 3',
    desc: 'Kiểm tra mã giao dịch, chứng từ sao kê để kích hoạt dự án và quản lý kết nối API Thanh toán / Email.',
  },
  logs: {
    breadcrumb: 'Nhật ký, Backup & Sự cố',
    tag: 'AUDIT TRAILS & BẢO MẬT',
    title: 'Nhật ký kiểm toán & Sao lưu định kỳ',
    desc: 'Theo dõi mọi thao tác phân quyền, đăng nhập bất thường và khôi phục dữ liệu từ bản Backup.',
  },
  profile: {
    breadcrumb: 'Hồ sơ cá nhân',
    tag: 'TÀI KHOẢN QUẢN TRỊ VIÊN',
    title: 'Hồ sơ cá nhân',
    desc: 'Cập nhật thông tin liên hệ của tài khoản quản trị.',
  },
};

export const PERMISSION_OPTIONS = [
  { key: 'execute_task', label: 'Thực thi Task & Ghi nhận Timesheet', group: 'Member' },
  { key: 'submit_deliverable', label: 'Nộp sản phẩm bàn giao (Self-QA)', group: 'Member' },
  { key: 'approve_qa', label: 'Kiểm duyệt QA nội bộ & Đánh giá KPI', group: 'Manager' },
  { key: 'manage_contracts', label: 'Lập báo giá, Hợp đồng & Điều phối dự án', group: 'Manager' },
  { key: 'reconcile_payment', label: 'Đối soát giao dịch tài chính độc lập', group: 'Admin' },
];

export const ROLE_DEFAULT_PERMISSIONS = {
  Manager: ['execute_task', 'submit_deliverable', 'approve_qa', 'manage_contracts'],
  Member: ['execute_task', 'submit_deliverable'],
};

export const STATUS_BADGE_MAP = {
  Active: 'bg-emerald-50 text-emerald-700',
  'Chờ kích hoạt': 'bg-amber-50 text-amber-700',
  'Đã khóa': 'bg-red-50 text-red-700',
};
export const BACKEND_ORIGIN = 'http://localhost:5000';

export const formatCurrency = (value) => {
  if (value === null || value === undefined || value === '') return '—';
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(Number(value));
};

export const resolveTemplateUrl = (url) => {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/uploads/')) return encodeURI(`${BACKEND_ORIGIN}${url}`);
  return null;
};

export const getTemplateDisplayName = (url) => {
  if (!url) return 'Chưa gắn mẫu';
  try {
    const clean = url.split('?')[0].split('#')[0];
    const fileName = clean.substring(clean.lastIndexOf('/') + 1);
    return decodeURIComponent(fileName) || url;
  } catch {
    return url;
  }
};

export const CATALOG_STATUS_BADGE_MAP = {
  'Đang hoạt động': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Ẩn / Ngưng cung cấp': 'bg-slate-100 text-slate-600 border-slate-200',
};
export const ADMIN_PAYMENT_STATUS_BADGE = {
  'Chờ đối soát': 'bg-sky-50 text-sky-700 border-sky-200',
  'Lỗi / Thiếu tiền': 'bg-rose-50 text-rose-700 border-rose-200',
  'Chờ thanh toán': 'bg-amber-50 text-amber-800 border-amber-200',
  'Đã thanh toán': 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const INTEGRATION_STATUS_BADGE = {
  'Đang kết nối': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Chưa kích hoạt': 'bg-slate-100 text-slate-600 border-slate-200',
  'Tạm ngưng': 'bg-amber-50 text-amber-800 border-amber-200',
};

export const getPaymentTurnLabel = (turn) => {
  if (turn === 1) return 'Đợt 1 · Đặt cọc kích hoạt';
  if (turn === 2) return 'Đợt 2 · Giữa kỳ';
  if (turn === 3) return 'Đợt 3 · Tất toán';
  return `Đợt ${turn} · Phụ lục phát sinh`;
};