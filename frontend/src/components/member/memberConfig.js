export const BACKEND_ORIGIN = 'http://localhost:5000';

export const cardClass = 'rounded-2xl border border-[#e4e8e5] bg-white p-6 shadow-2xs';

export const btnPrimarySm =
  'cursor-pointer rounded-lg bg-[#154734] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0f3728] disabled:cursor-not-allowed disabled:opacity-50';

export const btnOutlineSm =
  'cursor-pointer rounded-lg border border-[#cfd8d3] bg-white px-3.5 py-2 text-xs font-semibold text-[#10231b] transition hover:bg-[#f5f7f6] disabled:cursor-not-allowed disabled:opacity-50';

export const resolveAttachmentUrl = (url) => {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  const full = `${BACKEND_ORIGIN}${url.startsWith('/') ? url : `/${url}`}`;
  return encodeURI(full);
};

export const getAttachmentName = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  try {
    const clean = url.split('?')[0].split('#')[0];
    const fileName = clean.substring(clean.lastIndexOf('/') + 1);
    return decodeURIComponent(fileName) || 'Tệp đính kèm';
  } catch {
    return 'Tệp đính kèm';
  }
};

export const MEMBER_TASK_STATUS_BADGE = {
  'Mới tạo': 'bg-slate-100 text-slate-700 border-slate-200',
  'Đang làm': 'bg-sky-50 text-sky-700 border-sky-200',
  'Bị chặn': 'bg-rose-50 text-rose-700 border-rose-200',
  'Chờ duyệt': 'bg-amber-50 text-amber-800 border-amber-200',
  'Hoàn thành': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Đã đóng': 'bg-zinc-100 text-zinc-600 border-zinc-200',
};

export const PRIORITY_BADGE = {
  Thấp: 'bg-slate-100 text-slate-600',
  'Trung bình': 'bg-sky-50 text-sky-700',
  Cao: 'bg-amber-100 text-amber-800',
  'Khẩn cấp': 'bg-rose-100 text-rose-700',
};

export const QA_STATUS_BADGE = {
  'Chờ duyệt': 'bg-amber-50 text-amber-800 border-amber-200',
  Đạt: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Đạt QA': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Trả lại sửa': 'bg-rose-50 text-rose-700 border-rose-200',
  'Chưa đạt': 'bg-rose-50 text-rose-700 border-rose-200',
};

export const getMemberMenu = ({ activeTaskCount = 0, qaAlertCount = 0 } = {}) => [
  { key: 'overview', label: 'Tổng quan cá nhân' },
  { key: 'tasks', label: 'Công việc được giao', badge: activeTaskCount || null },
  { key: 'timesheet', label: 'Ghi nhận giờ làm' },
  { key: 'deliverables', label: 'Nộp bài & Phản hồi QA', badge: qaAlertCount || null },
];

export const MEMBER_TAB_META = {
  overview: {
    breadcrumb: 'Tổng quan cá nhân',
    tag: 'KHÔNG GIAN THÀNH VIÊN · NORI DELIVERY',
    title: 'Tổng quan công việc & KPI cá nhân',
    desc: 'Theo dõi các Task mới nhận (báo trước 24h), giờ công đã ghi nhận và phản hồi kiểm duyệt QA.',
  },
  tasks: {
    breadcrumb: 'Công việc được giao',
    tag: 'VÒNG ĐỜI TASK · TIẾP NHẬN & THỰC THI',
    title: 'Danh sách công việc của tôi',
    desc: 'Kiểm tra tính khả thi, chuyển trạng thái Đang làm hoặc báo Bị chặn kèm giải trình cho Manager.',
  },
  timesheet: {
    breadcrumb: 'Ghi nhận giờ làm',
    tag: 'TIME TRACKING · TIMESHEETS',
    title: 'Bộ đếm giờ & Nhật ký Timesheet',
    desc: 'Bấm giờ trực tiếp khi thực thi Task hoặc khai báo giờ công thủ công phục vụ hạch toán dự án.',
  },
  deliverables: {
    breadcrumb: 'Nộp bài & Phản hồi QA',
    tag: 'SELF-QA · BÀN GIAO & NGHIỆM THU NỘI BỘ',
    title: 'Kết quả đã nộp & Kiểm duyệt QA',
    desc: 'Theo dõi nhận xét QA từ Manager, sửa lại nếu bị trả về hoặc bàn giao mã nguồn để đóng Task.',
  },
  profile: {
    breadcrumb: 'Hồ sơ cá nhân',
    tag: 'TÀI KHOẢN THÀNH VIÊN',
    title: 'Hồ sơ cá nhân',
    desc: 'Cập nhật thông tin liên hệ và bảo mật tài khoản.',
  },
};