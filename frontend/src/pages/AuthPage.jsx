import { useState, useEffect } from 'react';
import { useNavigate, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth, ROLE_ROUTES } from '../context/AuthContext';

const API_BASE = 'http://localhost:5000/api/auth';

const inputClassName =
  'h-11 w-full rounded-xl border border-[#dfe4e0] bg-white px-3.5 text-sm text-[#10231b] outline-none transition focus:border-[#154734] focus:ring-2 focus:ring-[#154734]/15';

export default function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'forgot' | 'activate'
  const [alert, setAlert] = useState({ message: '', type: '' });
  const [submitting, setSubmitting] = useState(false);

  // 1. State Đăng nhập
  const [loginData, setLoginData] = useState({
    email: '',
    password: '',
    rememberMe: false,
  });

  // 2. State Đăng ký Client
  const [signupData, setSignupData] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  // 3. State Quên mật khẩu
  const [forgotStep, setForgotStep] = useState(1);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [forgotData, setForgotData] = useState({
    email: '',
    reset_code: '',
    new_password: '',
    confirm_password: '',
  });

  // 4. State Kích hoạt tài khoản nhân sự từ Gmail
  const [activateData, setActivateData] = useState({
    email: searchParams.get('email') || '',
    token: searchParams.get('activateToken') || '',
    password: '',
    confirmPassword: '',
  });

  const { user, loginSuccess } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const tokenParam = searchParams.get('activateToken');
    const emailParam = searchParams.get('email');
    if (tokenParam && emailParam) {
      setMode('activate');
      setActivateData((prev) => ({ ...prev, email: emailParam, token: tokenParam }));
    }
  }, [searchParams]);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);
  if (user) {
    return <Navigate to={ROLE_ROUTES[user.role] || '/client'} replace />;
  }

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setAlert({ message: '', type: '' });
    if (nextMode === 'forgot') setForgotStep(1);
  };

  // Xử lý Đăng nhập
  const handleLogin = async (e) => {
    e.preventDefault();
    setAlert({ message: '', type: '' });
    setSubmitting(true);

    try {
      const res = await fetch(`${API_BASE}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginData),
      });
      const data = await res.json();

      if (!res.ok) {
        setAlert({ message: data.message || 'Đăng nhập thất bại.', type: 'error' });
        setSubmitting(false);
        return;
      }

      loginSuccess(data.user, data.token);
      const targetRoute = ROLE_ROUTES[data.user.role] || '/client';
      navigate(targetRoute, { replace: true });
    } catch {
      setAlert({ message: 'Không thể kết nối tới Server Backend (Port 5000).', type: 'error' });
      setSubmitting(false);
    }
  };

  // Xử lý Đăng ký Client
  const handleSignup = async (e) => {
    e.preventDefault();
    setAlert({ message: '', type: '' });

    if (!signupData.full_name.trim() || !signupData.email.trim() || !signupData.phone.trim()) {
      setAlert({ message: 'Vui lòng nhập đầy đủ họ tên, email và số điện thoại.', type: 'error' });
      return;
    }
    if (signupData.password.length < 6) {
      setAlert({ message: 'Mật khẩu phải có tối thiểu 6 ký tự.', type: 'error' });
      return;
    }
    if (signupData.password !== signupData.confirmPassword) {
      setAlert({ message: 'Mật khẩu xác nhận không khớp.', type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: signupData.full_name.trim(),
          email: signupData.email.trim(),
          phone: signupData.phone.trim(),
          password: signupData.password,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setAlert({ message: data.message || 'Đăng ký tài khoản thất bại.', type: 'error' });
        setSubmitting(false);
        return;
      }

      const createdEmail = signupData.email.trim();
      setAlert({
        message: data.message || 'Đăng ký thành công! Đang chuyển về trang đăng nhập...',
        type: 'success',
      });
      setSignupData({
        full_name: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
      });
      setLoginData((prev) => ({ ...prev, email: createdEmail, password: '' }));
      setTimeout(() => setMode('login'), 1200);
    } catch {
      setAlert({ message: 'Không thể kết nối tới Server Backend (Port 5000).', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  // Xử lý Quên mật khẩu
    const handleSendResetCode = async (e) => {
    e?.preventDefault();
    setAlert({ message: '', type: '' });
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotData.email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAlert({ message: data.message || 'Không gửi được mã xác nhận.', type: 'error' });
      } else {
        setAlert({ message: data.message, type: 'success' });
        setForgotData((prev) => ({ ...prev, reset_code: '' }));
        setForgotStep(2);
        setResendCooldown(30);
      }
    } catch {
      setAlert({ message: 'Không thể kết nối tới Server Backend (Port 5000).', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setAlert({ message: '', type: '' });
    if (forgotData.new_password.length < 6) {
      setAlert({ message: 'Mật khẩu mới phải có tối thiểu 6 ký tự.', type: 'error' });
      return;
    }
    if (forgotData.new_password !== forgotData.confirm_password) {
      setAlert({ message: 'Mật khẩu xác nhận không khớp.', type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: forgotData.email.trim(),
          reset_code: forgotData.reset_code.trim(),
          new_password: forgotData.new_password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAlert({ message: data.message || 'Đặt lại mật khẩu thất bại.', type: 'error' });
      } else {
        setAlert({ message: data.message, type: 'success' });
        setLoginData((prev) => ({ ...prev, email: forgotData.email.trim() }));
        setTimeout(() => switchMode('login'), 1200);
      }
    } catch {
      setAlert({ message: 'Không thể kết nối tới Server Backend (Port 5000).', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  // Xử lý Kích hoạt tài khoản nhân sự
  const handleActivateAccount = async (e) => {
    e.preventDefault();
    setAlert({ message: '', type: '' });
    if (activateData.password.length < 6) {
      setAlert({ message: 'Vui lòng đặt mật khẩu tối thiểu 6 ký tự.', type: 'error' });
      return;
    }
    if (activateData.password !== activateData.confirmPassword) {
      setAlert({ message: 'Mật khẩu xác nhận không khớp.', type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/activate-account`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: activateData.email,
          token: activateData.token,
          password: activateData.password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAlert({ message: data.message || 'Kích hoạt thất bại.', type: 'error' });
        setSubmitting(false);
        return;
      }

      setAlert({ message: data.message, type: 'success' });
      setLoginData((prev) => ({ ...prev, email: activateData.email }));
      setSearchParams({});
      setTimeout(() => setMode('login'), 1400);
    } catch (err) {
      setAlert({ message: `Lỗi kết nối: ${err.message}`, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const isClientPortal = mode === 'signup';

  return (
    <div className="flex min-h-screen w-full bg-[#f6f6f2] text-[#10231b]">
      {/* CỘT TRÁI: THƯƠNG HIỆU NORI */}
      <div className="hidden w-[44%] flex-col justify-between bg-[#0f2b20] p-12 text-white lg:flex">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#ccf378] text-lg font-black text-[#0f2b20]">
            N
          </div>
          <div>
            <div className="text-lg font-extrabold tracking-wide">NORI</div>
            <div className="text-[11px] font-semibold tracking-[2px] text-emerald-200/80">
              {isClientPortal ? 'CLIENT PORTAL' : 'WORKSPACE'}
            </div>
          </div>
        </div>

        <div className="space-y-6 rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xs">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#ccf378]/15 px-3 py-1 text-[11px] font-bold text-[#ccf378]">
            ● {isClientPortal ? 'CỔNG KHÁCH HÀNG DOANH NGHIỆP' : 'HỆ THỐNG QUẢN TRỊ NGUỒN LỰC & DỊCH VỤ'}
          </span>
          <h1 className="text-3xl font-extrabold leading-tight">
            {isClientPortal
              ? 'Khởi tạo yêu cầu dịch vụ & theo dõi tiến độ minh bạch.'
              : 'Điều phối dự án, nguồn lực & hợp đồng tập trung.'}
          </h1>
          <p className="text-sm leading-relaxed text-emerald-100/80">
            {isClientPortal
              ? 'Tài khoản đăng ký công khai được cấp quyền Client mặc định để đặt dịch vụ, duyệt báo giá, thanh toán và nghiệm thu sản phẩm.'
              : 'Tự động nhận diện vai trò (Admin, Manager, Member, Client) và điều hướng vào đúng không gian làm việc.'}
          </p>

          
        </div>

        <p className="text-xs text-emerald-200/60">
          © 2026 Nori Workspace — Tách bạch nhân sự nội bộ (Admin mời) và khách hàng (đăng ký công khai).
        </p>
      </div>

      {/* CỘT PHẢI: BIỂU MẪU */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-3xl border border-[#e4e8e5] bg-white p-8 shadow-xs">
          {alert.message && (
            <div
              className={`mb-5 rounded-xl border px-4 py-3 text-xs font-medium ${
                alert.type === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              {alert.message}
            </div>
          )}

          {/* 1. FORM ĐĂNG NHẬP */}
          {mode === 'login' && (
            <>
              <div className="mb-6">
                <span className="mb-1.5 inline-block text-[11px] font-bold tracking-[1.5px] text-[#154734]">
                  NORI WORKSPACE
                </span>
                <h2 className="mb-1.5 text-2xl font-extrabold text-[#10231b]">Chào mừng trở lại</h2>
                <p className="text-xs text-[#64746d]">
                  Nhập Email và Mật khẩu để truy cập vào không gian làm việc của bạn.
                </p>
              </div>

              <form onSubmit={handleLogin} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1d332a]">Địa chỉ Email *</label>
                  <input
                    type="email"
                    placeholder="name@company.com"
                    className={inputClassName}
                    value={loginData.email}
                    onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1d332a]">Mật khẩu *</label>
                  <input
                    type="password"
                    placeholder="••••••••••••"
                    className={inputClassName}
                    value={loginData.password}
                    onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                    required
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="flex cursor-pointer items-center gap-2 text-[#4a5d54]">
                    <input
                      type="checkbox"
                      checked={loginData.rememberMe}
                      onChange={(e) => setLoginData({ ...loginData, rememberMe: e.target.checked })}
                    />
                    Ghi nhớ đăng nhập (30 ngày)
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="cursor-pointer font-bold text-[#154734] hover:underline"
                  >
                    Quên mật khẩu?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-1 h-11 w-full cursor-pointer rounded-xl bg-[#154734] text-sm font-bold text-white transition hover:bg-[#0f3728] disabled:opacity-60"
                >
                  {submitting ? 'Đang kiểm tra...' : 'Đăng nhập vào Workspace  →'}
                </button>
              </form>

              <p className="mt-6 text-center text-xs text-[#64746d]">
                Khách hàng chưa có tài khoản?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="cursor-pointer font-extrabold text-[#154734] underline"
                >
                  Đăng ký Client Portal
                </button>
              </p>
            </>
          )}

          {/* 2. FORM ĐĂNG KÝ CLIENT */}
          {mode === 'signup' && (
            <>
              <div className="mb-6">
                <span className="mb-1.5 inline-block text-[11px] font-bold tracking-[1.5px] text-[#154734]">
                  NORI CLIENT PORTAL
                </span>
                <h2 className="mb-1.5 text-2xl font-extrabold text-[#10231b]">
                  Đăng ký tài khoản Khách hàng
                </h2>
                <p className="text-xs text-[#64746d]">
                  Tài khoản tự đăng ký sẽ được gán vai trò <strong>Client</strong> mặc định.
                </p>
              </div>

              <form onSubmit={handleSignup} className="flex flex-col gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1d332a]">
                    Họ và tên *
                  </label>
                  <input
                    type="text"
                    placeholder="VD: Nguyễn Văn A"
                    className={inputClassName}
                    value={signupData.full_name}
                    onChange={(e) => setSignupData({ ...signupData, full_name: e.target.value })}
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1d332a]">Email *</label>
                  <input
                    type="email"
                    placeholder="contact@company.com"
                    className={inputClassName}
                    value={signupData.email}
                    onChange={(e) => setSignupData({ ...signupData, email: e.target.value })}
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1d332a]">Số điện thoại liên hệ *</label>
                  <input
                    type="tel"
                    placeholder="VD: 0909123456"
                    className={inputClassName}
                    value={signupData.phone}
                    onChange={(e) => setSignupData({ ...signupData, phone: e.target.value })}
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1d332a]">
                    Mật khẩu (Tối thiểu 6 ký tự) *
                  </label>
                  <input
                    type="password"
                    placeholder="Nhập mật khẩu bảo mật"
                    className={inputClassName}
                    value={signupData.password}
                    onChange={(e) => setSignupData({ ...signupData, password: e.target.value })}
                    minLength={6}
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1d332a]">Xác nhận mật khẩu *</label>
                  <input
                    type="password"
                    placeholder="Nhập lại mật khẩu"
                    className={inputClassName}
                    value={signupData.confirmPassword}
                    onChange={(e) =>
                      setSignupData({ ...signupData, confirmPassword: e.target.value })
                    }
                    minLength={6}
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-1 h-11 w-full cursor-pointer rounded-xl bg-[#154734] text-sm font-bold text-white transition hover:bg-[#0f3728] disabled:opacity-60"
                >
                  {submitting ? 'Đang khởi tạo tài khoản...' : 'Tạo tài khoản Client  →'}
                </button>
              </form>

              <p className="mt-5 text-center text-xs text-[#64746d]">
                Đã có tài khoản?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="cursor-pointer font-extrabold text-[#154734] underline"
                >
                  Đăng nhập ngay
                </button>
              </p>
            </>
          )}

          {/* 3. FORM QUÊN MẬT KHẨU */}
          {mode === 'forgot' && (
            <>
              <div className="mb-6">
                <span className="mb-1.5 inline-block text-[11px] font-bold tracking-[1.5px] text-[#154734]">
                  KHÔI PHỤC TÀI KHOẢN
                </span>
                <h2 className="mb-1.5 text-2xl font-extrabold text-[#10231b]">Quên mật khẩu</h2>
                <p className="text-xs text-[#64746d]">
                  {forgotStep === 1
                    ? 'Nhập email đã đăng ký để nhận mã xác nhận 6 chữ số.'
                    : 'Nhập mã xác nhận đã gửi về email và đặt mật khẩu mới.'}
                </p>
              </div>

              {forgotStep === 1 ? (
                <form onSubmit={handleSendResetCode} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-[#1d332a]">Email tài khoản *</label>
                    <input
                      type="email"
                      placeholder="name@company.com"
                      className={inputClassName}
                      value={forgotData.email}
                      onChange={(e) => setForgotData({ ...forgotData, email: e.target.value })}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-11 w-full cursor-pointer rounded-xl bg-[#154734] text-sm font-bold text-white transition hover:bg-[#0f3728] disabled:opacity-60"
                  >
                    {submitting ? 'Đang gửi mã...' : 'Gửi mã xác nhận  →'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="flex flex-col gap-3.5">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-[#1d332a]">Mã xác nhận 6 số *</label>
                    <input
                      type="text"
                      placeholder="VD: 123456"
                      className={inputClassName}
                      value={forgotData.reset_code}
                      onChange={(e) => setForgotData({ ...forgotData, reset_code: e.target.value })}
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-[#1d332a]">Mật khẩu mới *</label>
                    <input
                      type="password"
                      placeholder="Tối thiểu 6 ký tự"
                      className={inputClassName}
                      value={forgotData.new_password}
                      onChange={(e) =>
                        setForgotData({ ...forgotData, new_password: e.target.value })
                      }
                      minLength={6}
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-[#1d332a]">Xác nhận mật khẩu *</label>
                    <input
                      type="password"
                      placeholder="Nhập lại mật khẩu mới"
                      className={inputClassName}
                      value={forgotData.confirm_password}
                      onChange={(e) =>
                        setForgotData({ ...forgotData, confirm_password: e.target.value })
                      }
                      minLength={6}
                      required
                    />
                    <div>
                      <button
                        type="button"
                        disabled={submitting || resendCooldown > 0}
                        onClick={() => handleSendResetCode()}
                        className="h-10 w-full cursor-pointer rounded-xl border border-[#cfd8d3] bg-white text-xs font-bold text-[#154734] transition hover:bg-[#f5f7f6] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {resendCooldown > 0
                          ? `Gửi lại mã xác nhận (${resendCooldown}s)`
                          : 'Gửi lại mã xác nhận mới'}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-11 w-full cursor-pointer rounded-xl bg-[#154734] text-sm font-bold text-white transition hover:bg-[#0f3728] disabled:opacity-60"
                  >
                    {submitting ? 'Đang cập nhật...' : 'Đặt lại mật khẩu  →'}
                  </button>
                </form>
              )}

              <p className="mt-5 text-center text-xs text-[#64746d]">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="cursor-pointer font-extrabold text-[#154734] underline"
                >
                  ← Quay lại đăng nhập
                </button>
              </p>
            </>
          )}

          {/* 4. FORM KÍCH HOẠT TÀI KHOẢN NHÂN SỰ */}
          {mode === 'activate' && (
            <>
              <div className="mb-6">
                <span className="mb-1.5 inline-block text-[11px] font-bold tracking-[1.5px] text-[#154734]">
                  XÁC NHẬN LỜI MỜI NỘI BỘ
                </span>
                <h2 className="mb-1.5 text-2xl font-extrabold text-[#10231b]">
                  Kích hoạt tài khoản
                </h2>
                <p className="text-xs text-[#64746d]">
                  Thiết lập mật khẩu cá nhân cho tài khoản <strong>{activateData.email}</strong> để
                  hoàn tất kích hoạt.
                </p>
              </div>

              <form onSubmit={handleActivateAccount} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1d332a]">Mật khẩu mới *</label>
                  <input
                    type="password"
                    placeholder="Tối thiểu 6 ký tự"
                    className={inputClassName}
                    value={activateData.password}
                    onChange={(e) => setActivateData({ ...activateData, password: e.target.value })}
                    minLength={6}
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#1d332a]">Xác nhận mật khẩu *</label>
                  <input
                    type="password"
                    placeholder="Nhập lại mật khẩu mới"
                    className={inputClassName}
                    value={activateData.confirmPassword}
                    onChange={(e) =>
                      setActivateData({ ...activateData, confirmPassword: e.target.value })
                    }
                    minLength={6}
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-1 h-11 w-full cursor-pointer rounded-xl bg-[#154734] text-sm font-bold text-white transition hover:bg-[#0f3728] disabled:opacity-60"
                >
                  {submitting ? 'Đang kích hoạt...' : 'Xác nhận & Kích hoạt tài khoản  →'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}