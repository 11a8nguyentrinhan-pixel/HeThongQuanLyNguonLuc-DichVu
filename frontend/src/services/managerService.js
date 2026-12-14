const REQUEST_API = 'http://localhost:5000/api/service-requests/manager';
const QUOTE_CONTRACT_API = 'http://localhost:5000/api/quotes-contracts/manager';
const PROJECT_API = 'http://localhost:5000/api/projects/manager';
const PROJECT_ROOT_API = 'http://localhost:5000/api/projects';
const PAYMENT_API = 'http://localhost:5000/api/payments/manager';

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
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
};

export const managerService = {
  // --- Tiếp nhận & Thẩm định yêu cầu ---
  getAllRequests: (token) => request(`${REQUEST_API}/all`, { token }),

  claimRequest: (token, requestId) =>
    request(`${REQUEST_API}/${requestId}/claim`, { method: 'PATCH', token }),

  reviewRequest: (token, requestId, payload) =>
    request(`${REQUEST_API}/${requestId}/review`, {
      method: 'PATCH',
      token,
      body: payload,
    }),
  // --- Lập báo giá & Soạn hợp đồng ---
  getQuoteContractData: (token) => request(`${QUOTE_CONTRACT_API}/data`, { token }),
  createQuotation: (token, payload) =>
    request(`${QUOTE_CONTRACT_API}/quotes`, { method: 'POST', token, body: payload }),
  updateQuotationStatus: (token, quoteId, status) =>
    request(`${QUOTE_CONTRACT_API}/quotes/${quoteId}/status`, {
      method: 'PATCH',
      token,
      body: { status },
    }),
  createContract: (token, formData) =>
    request(`${QUOTE_CONTRACT_API}/contracts`, {
      method: 'POST',
      token,
      body: formData,
      isFormData: true,
    }),
  sendContractToClient: (token, contractId) =>
    request(`${QUOTE_CONTRACT_API}/contracts/${contractId}/send`, { method: 'PATCH', token }),
  // --- Khởi tạo Dự án & Phân công Task ---
  getProjectWorkspace: (token) => request(`${PROJECT_API}/workspace`, { token }),
  createProject: (token, payload) =>
    request(`${PROJECT_API}/projects`, { method: 'POST', token, body: payload }),
  updateProject: (token, projectId, payload) =>
    request(`${PROJECT_API}/projects/${projectId}`, { method: 'PATCH', token, body: payload }),
  createTask: (token, payload) =>
    request(`${PROJECT_API}/tasks`, { method: 'POST', token, body: payload }),
  updateTask: (token, taskId, payload) =>
    request(`${PROJECT_API}/tasks/${taskId}`, { method: 'PATCH', token, body: payload }),
  // --- Giám sát Kanban, Timesheet & Đánh giá KPI ---
  getMonitorData: (token) => request(`${PROJECT_API}/monitor/data`, { token }),
  resolveBlockedTask: (token, taskId, payload) =>
    request(`${PROJECT_API}/monitor/tasks/${taskId}/resolve`, {
      method: 'PATCH',
      token,
      body: payload,
    }),
  adjustTaskKpi: (token, taskId, payload) =>
    request(`${PROJECT_API}/monitor/tasks/${taskId}/kpi`, {
      method: 'PATCH',
      token,
      body: payload,
    }),
  updateWeeklyRisk: (token, projectId, risk_assessment) =>
    request(`${PROJECT_API}/monitor/projects/${projectId}/risk`, {
      method: 'PATCH',
      token,
      body: { risk_assessment },
    }),
    // --- Kiểm duyệt QA, Phản hồi Client & Đóng dự án ---
  getQaWorkspace: (token) => request(`${PROJECT_API}/qa/workspace`, { token }),
  reviewDeliverable: (token, deliverableId, payload) =>
    request(`${PROJECT_API}/qa/deliverables/${deliverableId}/review`, {
      method: 'PATCH',
      token,
      body: payload,
    }),
  handleClientFeedback: (token, feedbackId, action) =>
    request(`${PROJECT_API}/qa/feedbacks/${feedbackId}`, {
      method: 'PATCH',
      token,
      body: { action },
    }),
  closeProject: (token, projectId, payload) =>
    request(`${PROJECT_API}/qa/projects/${projectId}/close`, {
      method: 'PATCH',
      token,
      body: payload,
    }),
    // --- Trao đổi tiến độ 2 chiều với Client theo dự án ---
  getProjectMessages: (token, projectId) =>
    request(`${PROJECT_ROOT_API}/${projectId}/messages`, { token }),
  sendProjectMessage: (token, projectId, content) =>
    request(`${PROJECT_ROOT_API}/${projectId}/messages`, {
      method: 'POST',
      token,
      body: { content },
    }),
    // --- Điều phối thanh toán trước khi triển khai ---
  getPayments: (token) => request(`${PAYMENT_API}/list`, { token }),
  resubmitPaymentProof: (token, paymentId, formData) =>
    request(`${PAYMENT_API}/${paymentId}/resubmit-proof`, {
      method: 'POST',
      token,
      body: formData,
      isFormData: true,
    }),
};