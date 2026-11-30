const MEMBER_API = 'http://localhost:5000/api/member';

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

export const memberService = {
  getWorkspace: (token) => request(`${MEMBER_API}/workspace`, { token }),
  updateTaskStatus: (token, taskId, payload) =>
    request(`${MEMBER_API}/tasks/${taskId}/status`, { method: 'PATCH', token, body: payload }),
  startTimesheet: (token, payload) =>
    request(`${MEMBER_API}/timesheets/start`, { method: 'POST', token, body: payload }),
  stopTimesheet: (token, timesheetId, payload) =>
    request(`${MEMBER_API}/timesheets/${timesheetId}/stop`, {
      method: 'PATCH',
      token,
      body: payload,
    }),
  logManualTimesheet: (token, payload) =>
    request(`${MEMBER_API}/timesheets/manual`, { method: 'POST', token, body: payload }),
  submitDeliverable: (token, taskId, formData) =>
    request(`${MEMBER_API}/tasks/${taskId}/deliverables`, {
      method: 'POST',
      token,
      body: formData,
      isFormData: true,
    }),
  handoverDeliverable: (token, deliverableId, source_code_url) =>
    request(`${MEMBER_API}/deliverables/${deliverableId}/handover`, {
      method: 'PATCH',
      token,
      body: { source_code_url },
    }),
};