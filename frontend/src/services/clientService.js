const API_BASE = 'http://localhost:5000/api/service-requests';
const QUOTE_CONTRACT_API = 'http://localhost:5000/api/quotes-contracts/client';
const PROJECT_API = 'http://localhost:5000/api/projects';
const PAYMENT_API = 'http://localhost:5000/api/payments/client';
const DELIVERY_API = 'http://localhost:5000/api/client-deliveries';

const getToken = (token) =>
  token || localStorage.getItem('nova_token') || localStorage.getItem('token');

const request = async (url, { method = 'GET', token, body, isFormData = false } = {}) => {
  const headers = {
    Authorization: `Bearer ${getToken(token)}`,
    ...(!isFormData && body ? { 'Content-Type': 'application/json' } : {}),
  };

  const res = await fetch(url, {
    method,
    headers,
    ...(body ? { body: isFormData ? body : JSON.stringify(body) } : {}),
  });

  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
};

export const clientService = {
  getCatalogs: (token) => request(`${API_BASE}/catalogs`, { token }),

  getMyRequests: (token) => request(`${API_BASE}/my`, { token }),

  createRequest: (token, formData) =>
    request(API_BASE, { method: 'POST', token, body: formData, isFormData: true }),

  clarifyRequest: (token, requestId, formData) =>
    request(`${API_BASE}/${requestId}/clarify`, {
      method: 'PUT',
      token,
      body: formData,
      isFormData: true,
    }),
    // --- Tiếp nhận báo giá & Ký hợp đồng ---
  getQuoteContractData: (token) => request(`${QUOTE_CONTRACT_API}/data`, { token }),
  respondQuotation: (token, quoteId, action) =>
    request(`${QUOTE_CONTRACT_API}/quotes/${quoteId}/respond`, {
      method: 'PATCH',
      token,
      body: { action },
    }),
  signContract: (token, contractId, agreed) =>
    request(`${QUOTE_CONTRACT_API}/contracts/${contractId}/sign`, {
      method: 'PATCH',
      token,
      body: { agreed },
    }),
    // --- Dự án của tôi & Trao đổi tiến độ với Manager ---
  getMyProjects: (token) => request(`${PROJECT_API}/client/my`, { token }),
  getProjectMessages: (token, projectId) =>
    request(`${PROJECT_API}/${projectId}/messages`, { token }),
  sendProjectMessage: (token, projectId, content) =>
    request(`${PROJECT_API}/${projectId}/messages`, {
      method: 'POST',
      token,
      body: { content },
    }),
    // --- Thanh toán & Gửi chứng từ đối soát ---
  getMyPayments: (token) => request(`${PAYMENT_API}/my`, { token }),
  submitPayment: (token, paymentId, formData) =>
    request(`${PAYMENT_API}/${paymentId}/pay`, {
      method: 'POST',
      token,
      body: formData,
      isFormData: true,
    }),
    // --- Bàn giao, Phản hồi kiểm thử & Nghiệm thu ---
  getDeliverables: (token) => request(DELIVERY_API, { token }),
  submitDeliveryFeedback: (token, deliverableId, payload) =>
    request(`${DELIVERY_API}/${deliverableId}/feedback`, {
      method: 'POST',
      token,
      body: payload,
    }),
  confirmDeliveryAcceptance: (token, deliverableId, payload = {}) =>
    request(`${DELIVERY_API}/${deliverableId}/accept`, {
      method: 'POST',
      token,
      body: payload,
    }),
};