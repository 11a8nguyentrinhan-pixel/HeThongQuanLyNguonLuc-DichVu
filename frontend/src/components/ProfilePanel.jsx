import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';

const API_PROFILE = 'http://localhost:5000/api/auth/profile';

export default function ProfilePanel({ user: propUser }) {
  const { user: authUser, token, updateUser } = useAuth();
  const currentUser = propUser || authUser;

  const [fullName, setFullName] = useState(currentUser?.full_name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });

  useEffect(() => {
    setFullName(currentUser?.full_name || '');
    setPhone(currentUser?.phone || '');
  }, [currentUser?.full_name, currentUser?.phone]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });

    if (!fullName.trim() || !phone.trim()) {
      setNotice({ type: 'error', text: 'Vui lòng nhập đầy đủ họ tên và số điện thoại.' });
      return;
    }
    if (!/^\d{10}$/.test(phone.trim())) {
      setNotice({ type: 'error', text: 'Số điện thoại phải gồm đúng 10 chữ số.' });
      return;
    }

    setSubmitting(true);
    try {
      const authToken = token || localStorage.getItem('nova_token');
      const res = await fetch(API_PROFILE, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: phone.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: 'error', text: data.message || 'Cập nhật hồ sơ thất bại.' });
        return;
      }

      if (data.user) {
        updateUser(data.user);
      }
      setNotice({ type: 'success', text: data.message || 'Cập nhật hồ sơ thành công!' });
    } catch {
      setNotice({ type: 'error', text: 'Không thể kết nối tới máy chủ Backend.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#e4e8e5] bg-white p-6 shadow-2xs"
    >
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-[#10231b]">Hồ sơ cá nhân</h3>
          <p className="mt-0.5 text-xs text-[#6b7c74]">
            Thông tin định danh được đồng bộ từ bảng users &amp; roles.
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          {currentUser?.status || 'Active'}
        </span>
      </div>

      {notice.text && (
        <div
          className={`mb-4 rounded-xl border px-4 py-3 text-xs font-medium ${
            notice.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-[#1d332a]">Họ và tên *</label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            className="rounded-xl border border-[#dfe4e0] px-3.5 py-2.5 text-sm outline-none focus:border-[#154734]"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-[#1d332a]">Email đăng nhập</label>
          <input
            type="email"
            value={currentUser?.email || ''}
            disabled
            className="rounded-xl border border-[#dfe4e0] bg-[#f3f5f4] px-3.5 py-2.5 text-sm text-[#6b7c74]"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-[#1d332a]">Số điện thoại *</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            className="rounded-xl border border-[#dfe4e0] px-3.5 py-2.5 text-sm outline-none focus:border-[#154734]"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-[#1d332a]">Vai trò hệ thống (Role)</label>
          <input
            type="text"
            value={currentUser?.role || ''}
            disabled
            className="rounded-xl border border-[#dfe4e0] bg-[#f3f5f4] px-3.5 py-2.5 text-sm text-[#6b7c74]"
          />
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="cursor-pointer rounded-lg bg-[#154734] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0f3728] disabled:opacity-50"
        >
          {submitting ? 'Đang lưu...' : 'Lưu thay đổi hồ sơ'}
        </button>
      </div>
    </form>
  );
}