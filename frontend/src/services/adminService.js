const STAFF_API = 'http://localhost:5000/api/staff';
const LOGS_API = 'http://localhost:5000/api/logs';
const CATALOGS_API = 'http://localhost:5000/api/catalogs';
const PAYMENTS_ADMIN_API = 'http://localhost:5000/api/payments/admin';

const getAuthHeaders = (token, isJson = false) => {
  const authToken =
    token || localStorage.getItem('nova_token') || localStorage.getItem('token');
  return {
    ...(isJson ? { 'Content-Type': 'application/json' } : {}),
    Authorization: `Bearer ${authToken}`,
  };
};

const request = async (url, { method = 'GET', token, body, isFormData = false } = {}) => {
  const res = await fetch(url, {
    method,
    headers: getAuthHeaders(token, !isFormData && Boolean(body)),
    ...(body ? { body: isFormData ? body : JSON.stringify(body) } : {}),
  });
  const rawText = await res.text();
  let data = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    data = { message: `Máy chủ trả về phản hồi không hợp lệ (HTTP ${res.status}).` };
  }
  return { ok: res.ok, status: res.status, data };
};


export const adminService = {
  // Nhân sự (Staff)
  getStaffList: (token) => request(STAFF_API, { token }),

  inviteStaff: (token, payload) =>
    request(`${STAFF_API}/invite`, { method: 'POST', token, body: payload }),

  resendInvite: (token, staffId) =>
    request(`${STAFF_API}/${staffId}/resend-invite`, { method: 'POST', token }),

  cancelInvite: (token, staffId) =>
    request(`${STAFF_API}/${staffId}/cancel-invite`, { method: 'DELETE', token }),

  updateStaffStatus: (token, staffId, payload) =>
    request(`${STAFF_API}/${staffId}/status`, { method: 'PATCH', token, body: payload }),

  updateStaffRole: (token, staffId, payload) =>
    request(`${STAFF_API}/${staffId}/role`, { method: 'PATCH', token, body: payload }),
  // Danh mục gói dịch vụ & Mẫu hợp đồng (service_catalogs)
  getCatalogs: (token) => request(CATALOGS_API, { token }),

  createCatalog: (token, formData) =>
    request(CATALOGS_API, { method: 'POST', token, body: formData, isFormData: true }),

  updateCatalog: (token, catalogId, formData) =>
    request(`${CATALOGS_API}/${catalogId}`, {
      method: 'PUT',
      token,
      body: formData,
      isFormData: true,
    }),

  toggleCatalogStatus: (token, catalogId, status) =>
    request(`${CATALOGS_API}/${catalogId}/status`, {
      method: 'PATCH',
      token,
      body: { status },
    }),
    // Đối soát thanh toán & Cấu hình tích hợp API cổng thanh toán
  getReconcileWorkspace: (token) => request(`${PAYMENTS_ADMIN_API}/workspace`, { token }),

  reconcilePayment: (token, paymentId, payload) =>
    request(`${PAYMENTS_ADMIN_API}/${paymentId}/reconcile`, {
      method: 'PATCH',
      token,
      body: payload,
    }),

  saveApiIntegration: (token, payload) =>
    request(`${PAYMENTS_ADMIN_API}/integrations`, {
      method: 'POST',
      token,
      body: payload,
      isFormData: payload instanceof FormData,
    }),

  testApiIntegration: (token, payload) =>
    request(`${PAYMENTS_ADMIN_API}/integrations/test`, {
      method: 'POST',
      token,
      body: payload,
    }),
  // Nhật ký kiểm toán, Tổng quan thật, Sao lưu & Xử lý sự cố
  getAuditLogs: (token, category = 'ALL') =>
    request(`${LOGS_API}${category && category !== 'ALL' ? `?category=${encodeURIComponent(category)}` : ''}`, {
      token,
    }),
  getOverviewStats: (token) => request(`${LOGS_API}/overview`, { token }),
  createBackup: (token, note = '') =>
    request(`${LOGS_API}/backup`, { method: 'POST', token, body: { note } }),
  restoreBackup: (token, payload) =>
    request(`${LOGS_API}/restore`, { method: 'POST', token, body: payload }),
  reportIncident: (token, payload) =>
    request(`${LOGS_API}/incidents`, { method: 'POST', token, body: payload }),
};