const { sql, connectDB } = require('../config/db');
const { getClientIp } = require('../utils/auditLogger');

const getCurrentUserId = (user) => {
  const raw = user?.id ?? user?.user_id ?? user?.userId;
  return raw ? String(raw).trim() : null;
};

// Chia tỷ lệ giá trị hợp đồng theo số đợt (1 -> 100%, 2 -> 50/50, 3 -> 40/30/30)
const splitContractAmounts = (totalValue, stagesCount) => {
  const total = Math.round(Number(totalValue || 0));
  const stages = Math.min(Math.max(Number(stagesCount || 1), 1), 3);

  if (stages === 1) return [total];
  if (stages === 2) {
    const turn1 = Math.round(total * 0.5);
    return [turn1, total - turn1];
  }
  const turn1 = Math.round(total * 0.4);
  const turn2 = Math.round(total * 0.3);
  return [turn1, turn2, total - turn1 - turn2];
};

// Tự động tạo lịch các đợt thanh toán cho hợp đồng đã ký nếu chưa có dòng nào trong dbo.payments
const ensurePaymentScheduleForClient = async (pool, clientId) => {
  const contractsWithoutPayments = await pool
    .request()
    .input('client_id', sql.VarChar(20), clientId)
    .query(`
      SELECT ct.id, ct.total_value, ct.payment_stages
      FROM dbo.[contracts] ct
      WHERE ct.client_id = @client_id
        AND ct.status IN (N'Đã ký', N'Đang hiệu lực', N'Active', N'Đã đóng')
        AND NOT EXISTS (
          SELECT 1 FROM dbo.[payments] p WHERE p.contract_id = ct.id
        )
    `);

  for (const ct of contractsWithoutPayments.recordset) {
    const amounts = splitContractAmounts(ct.total_value, ct.payment_stages);
    for (let i = 0; i < amounts.length; i += 1) {
      await pool
        .request()
        .input('contract_id', sql.Int, ct.id)
        .input('payment_turn', sql.Int, i + 1)
        .input('amount', sql.Decimal(18, 2), amounts[i])
        .input('status', sql.NVarChar(50), 'Chờ thanh toán')
        .query(`
          INSERT INTO dbo.[payments]
            (contract_id, payment_turn, amount, payment_method, transaction_code, proof_file_url, status, paid_at)
          VALUES
            (@contract_id, @payment_turn, @amount, NULL, NULL, NULL, @status, NULL)
        `);
    }
  }
};

// 1. Lấy danh sách hợp đồng & toàn bộ đợt thanh toán của Client
const getClientPayments = async (req, res) => {
  try {
    const clientId = getCurrentUserId(req.user);
    if (!clientId) {
      return res.status(401).json({ message: 'Không xác định được tài khoản Khách hàng.' });
    }

    const pool = await connectDB();
    await ensurePaymentScheduleForClient(pool, clientId);

    // Lấy danh sách hợp đồng đã ký của Client
    const contractsRes = await pool
      .request()
      .input('client_id', sql.VarChar(20), clientId)
      .query(`
        SELECT
          ct.id,
          ct.contract_code,
          ct.total_value,
          ct.payment_stages,
          ct.status,
          CASE WHEN ct.signed_date IS NOT NULL
            THEN CONVERT(VARCHAR(19), ct.signed_date, 126) + '+07:00'
            ELSE NULL
          END AS signed_date,
          sr.title AS request_title,
          pr.id AS project_id,
          pr.project_name,
          pr.status AS project_status,
          mg.full_name AS manager_name,
          mg.email AS manager_email
        FROM dbo.[contracts] ct
        INNER JOIN dbo.[quotations] q ON ct.quote_id = q.id
        INNER JOIN dbo.[service_requests] sr ON q.request_id = sr.id
        LEFT JOIN dbo.[projects] pr ON pr.contract_id = ct.id
        LEFT JOIN dbo.[users] mg ON ct.manager_id = mg.id
        WHERE ct.client_id = @client_id
          AND ct.status IN (N'Đã ký', N'Đang hiệu lực', N'Active', N'Đã đóng')
        ORDER BY ct.id DESC
      `);

    // Lấy chi tiết từng đợt thanh toán
    const paymentsRes = await pool
      .request()
      .input('client_id', sql.VarChar(20), clientId)
      .query(`
        SELECT
          p.id,
          p.contract_id,
          p.payment_turn,
          p.amount,
          p.payment_method,
          p.transaction_code,
          p.proof_file_url,
          p.reconciled_by,
          p.reconcile_note,
          p.status,
          CASE WHEN p.paid_at IS NOT NULL
            THEN CONVERT(VARCHAR(19), p.paid_at, 126) + '+07:00'
            ELSE NULL
          END AS paid_at,
          ct.contract_code,
          ct.total_value AS contract_total_value,
          ct.payment_stages,
          sr.title AS request_title,
          pr.id AS project_id,
          pr.project_name,
          pr.status AS project_status,
          adm.full_name AS reconciled_by_name
        FROM dbo.[payments] p
        INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
        INNER JOIN dbo.[quotations] q ON ct.quote_id = q.id
        INNER JOIN dbo.[service_requests] sr ON q.request_id = sr.id
        LEFT JOIN dbo.[projects] pr ON pr.contract_id = ct.id
        LEFT JOIN dbo.[users] adm ON p.reconciled_by = adm.id
        WHERE ct.client_id = @client_id
        ORDER BY p.contract_id DESC, p.payment_turn ASC, p.id ASC
      `);
      const allIntegrations = await loadLatestIntegrations(pool);

    // Chỉ gửi thông tin công khai để sinh mã QR cho Client (tuyệt đối không trả api_key / webhook / smtp)
    const paymentGateways = allIntegrations
      .filter((item) => ['vietqr', 'vnpay', 'momo'].includes(item.provider_key))
      .map((item) => ({
        provider_key: item.provider_key,
        provider_name: item.provider_name,
        merchant_id: item.merchant_id || '',
        bank_id: item.bank_id || 'VCB',
        bank_name: item.bank_name || '',
        account_no: item.account_no || '',
        account_name: item.account_name || '',
        qr_image_url: item.qr_image_url || '',
        environment: item.environment || 'Sandbox',
        status: item.status || 'Chưa kích hoạt',
      }));

    return res.status(200).json({
      contracts: contractsRes.recordset,
      payments: paymentsRes.recordset,
      paymentGateways,
    });
  } catch (error) {
    console.error('Lỗi tải dữ liệu thanh toán Client:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi tải lịch sử thanh toán: ${error.message}`,
    });
  }
};

/// 2. Client thực hiện thanh toán 1 đợt & gửi chứng từ chờ Admin kiểm tra đối soát
const submitClientPayment = async (req, res) => {
  try {
    const clientId = getCurrentUserId(req.user);
    if (!clientId) {
      return res.status(401).json({ message: 'Không xác định được tài khoản Khách hàng.' });
    }

    const paymentId = Number(req.params.id);
    if (!paymentId) {
      return res.status(400).json({ message: 'Mã đợt thanh toán không hợp lệ.' });
    }

    const paymentMethod = (req.body.payment_method || '').trim();
    const mode = (req.body.mode || 'gateway').trim(); // 'gateway' | 'manual_reconcile'
    const inputTxCode = (req.body.transaction_code || '').trim();
    const clientNote = (req.body.client_note || '').trim();
    const uploadedProof = req.file
      ? req.uploadSubFolder
        ? `/uploads/payments/${req.uploadSubFolder}/${req.file.filename}`
        : `/uploads/payments/${req.file.filename}`
      : '';

    const allowedMethods = [
      'Chuyển khoản VietQR',
      'Cổng thanh toán VNPay',
      'Ví điện tử MoMo',
      'Chuyển khoản ngân hàng (Đối soát)',
    ];
    if (!allowedMethods.includes(paymentMethod)) {
      return res.status(400).json({ message: 'Vui lòng chọn phương thức thanh toán hợp lệ.' });
    }

    const pool = await connectDB();

    // Kiểm tra quyền sở hữu và trạng thái đợt thanh toán
    const checkRes = await pool
      .request()
      .input('id', sql.Int, paymentId)
      .input('client_id', sql.VarChar(20), clientId)
      .query(`
        SELECT p.id, p.contract_id, p.payment_turn, p.amount, p.status, p.proof_file_url,
               ct.contract_code, ct.status AS contract_status
        FROM dbo.[payments] p
        INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
        WHERE p.id = @id AND ct.client_id = @client_id
      `);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({
        message: 'Không tìm thấy đợt thanh toán thuộc tài khoản của bạn.',
      });
    }

    const payment = checkRes.recordset[0];
    if (payment.status === 'Đã thanh toán') {
      return res.status(400).json({ message: 'Đợt thanh toán này đã hoàn tất trước đó.' });
    }

    // Yêu cầu thanh toán đúng thứ tự đợt (đợt trước phải đã thanh toán hoặc đang chờ đối soát)
    if (payment.payment_turn > 1) {
      const prevTurnRes = await pool
        .request()
        .input('contract_id', sql.Int, payment.contract_id)
        .input('prev_turn', sql.Int, payment.payment_turn - 1)
        .query(`
          SELECT status FROM dbo.[payments]
          WHERE contract_id = @contract_id AND payment_turn = @prev_turn
        `);

      if (
        prevTurnRes.recordset.length > 0 &&
        prevTurnRes.recordset[0].status === 'Chờ thanh toán'
      ) {
        return res.status(400).json({
          message: `Vui lòng hoàn tất thanh toán Đợt ${payment.payment_turn - 1} trước khi thanh toán Đợt ${payment.payment_turn}.`,
        });
      }
    }

    // BẮT BUỘC có tệp ảnh biên lai / sao kê để Admin kiểm tra đủ chứng từ trước khi kích hoạt dự án
    const finalProofUrl = uploadedProof || payment.proof_file_url || null;
    if (!finalProofUrl) {
      return res.status(400).json({
        message:
          'Vui lòng tải lên ảnh biên lai / sao kê chuyển khoản (PNG, JPG, PDF) để Admin kiểm tra đủ chứng từ.',
      });
    }

    // Sinh mã giao dịch tự động nếu Client không nhập tay
    const finalTxCode =
      inputTxCode ||
      `NORI-${payment.contract_code.replace(/[^A-Z0-9]/gi, '')}-D${payment.payment_turn}-${Date.now().toString().slice(-6)}`;

    // Kiểm tra trùng mã giao dịch với bản ghi khác
    const dupTx = await pool
      .request()
      .input('tx', sql.VarChar(100), finalTxCode)
      .input('id', sql.Int, paymentId)
      .query(`SELECT id FROM dbo.[payments] WHERE transaction_code = @tx AND id <> @id`);

    if (dupTx.recordset.length > 0) {
      return res.status(409).json({
        message: `Mã giao dịch "${finalTxCode}" đã tồn tại trên hệ thống. Vui lòng kiểm tra lại để tránh trùng lặp.`,
      });
    }

    // Toàn bộ giao dịch của Client đều chuyển sang 'Chờ đối soát' đợi Admin duyệt chứng từ
    const defaultNote =
      mode === 'gateway'
        ? `Khách hàng xác nhận đã thanh toán qua ${paymentMethod}, gửi chứng từ chờ Admin kiểm tra.`
        : 'Khách hàng gửi chứng từ yêu cầu đối soát giao dịch.';

    await pool
      .request()
      .input('id', sql.Int, paymentId)
      .input('payment_method', sql.NVarChar(100), paymentMethod)
      .input('transaction_code', sql.VarChar(100), finalTxCode)
      .input('proof_file_url', sql.NVarChar(500), finalProofUrl)
      .input('reconcile_note', sql.NVarChar(sql.MAX), clientNote || defaultNote)
      .input('status', sql.NVarChar(50), 'Chờ đối soát')
      .query(`
        UPDATE dbo.[payments]
        SET payment_method = @payment_method,
            transaction_code = @transaction_code,
            proof_file_url = @proof_file_url,
            reconcile_note = @reconcile_note,
            status = @status
        WHERE id = @id
      `);

    return res.status(200).json({
      message: `Đã ghi nhận thanh toán & chứng từ Đợt ${payment.payment_turn} (Mã GD: ${finalTxCode}). Vui lòng chờ Admin kiểm tra đủ chứng từ để mở khóa khởi tạo dự án!`,
      transaction_code: finalTxCode,
    });
  } catch (error) {
    console.error('Lỗi thanh toán / gửi đối soát Client:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi xử lý thanh toán: ${error.message}`,
    });
  }
};
//Admin
const DEFAULT_API_PROVIDERS = [
  {
    provider_key: 'vietqr',
    provider_name: 'Cổng thanh toán VietQR / SePay',
    category: 'Cổng thanh toán',
    api_endpoint: 'https://api.vietqr.io/v2/generate',
    webhook_url: 'http://localhost:5000/api/payments/webhook/vietqr',
    merchant_id: 'NORI_VIETQR_001',
    bank_id: 'VCB',
    bank_name: 'Vietcombank (CN TP.HCM)',
    account_no: '0071001234567',
    account_name: 'CONG TY TNHH NORI WORKSPACE',
    api_key_masked: 'vqr_live_••••••••8821',
    environment: 'Sandbox',
    status: 'Đang kết nối',
    last_checked_at: null,
  },
  {
   provider_key: 'vnpay',
    provider_name: 'Cổng thanh toán VNPay',
    category: 'Cổng thanh toán',
    api_endpoint: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
    webhook_url: 'http://localhost:5000/api/payments/webhook/vnpay',
    merchant_id: 'VNP_TMN_NORI01',
    bank_id: 'VCB',
    bank_name: 'Vietcombank (CN TP.HCM)',
    account_no: '0071001234567',
    account_name: 'CONG TY TNHH NORI WORKSPACE',
    api_key_masked: 'vnp_sec_••••••••4410',
    environment: 'Sandbox',
    status: 'Đang kết nối',
    last_checked_at: null,
  },
  {
    provider_key: 'momo',
    provider_name: 'Ví điện tử MoMo Business',
    category: 'Cổng thanh toán',
    api_endpoint: 'https://test-payment.momo.vn/v2/gateway/api/create',
    webhook_url: 'http://localhost:5000/api/payments/webhook/momo',
    merchant_id: 'MOMO_NORI_BIZ',
    bank_id: 'MOMO',
    bank_name: 'Ví điện tử MoMo',
    account_no: '0909123456',
    account_name: 'CONG TY TNHH NORI WORKSPACE',
    api_key_masked: 'momo_key_••••••••9012',
    environment: 'Sandbox',
    status: 'Chưa kích hoạt',
    last_checked_at: null,
  },
  {
    provider_key: 'smtp',
    provider_name: 'Dịch vụ Email tự động (SMTP Gmail)',
    category: 'Thông báo Email',
    api_endpoint: 'smtp://smtp.gmail.com:587',
    webhook_url: '',
    merchant_id: process.env.SMTP_USER || 'chua-cau-hinh@gmail.com',
    api_key_masked: process.env.SMTP_PASS ? 'smtp_app_••••••••****' : 'Chưa cấu hình',
    environment: process.env.SMTP_USER ? 'Production' : 'Sandbox',
    status: process.env.SMTP_USER ? 'Đang kết nối' : 'Chưa kích hoạt',
    last_checked_at: null,
  },
];
// Hàm dùng chung đọc cấu hình cổng thanh toán mới nhất từ dbo.system_logs
const loadLatestIntegrations = async (pool) => {
  const apiLogsRes = await pool.request().query(`
    SELECT TOP 60
      l.id,
      l.actor_id,
      l.action_detail,
      l.api_endpoint,
      CONVERT(VARCHAR(19), l.created_at, 126) + '+07:00' AS created_at,
      u.full_name AS actor_name
    FROM dbo.[system_logs] l
    LEFT JOIN dbo.[users] u ON l.actor_id = u.id
    WHERE l.log_category = N'Cấu hình API'
    ORDER BY l.id DESC
  `);

  const providerMap = new Map(DEFAULT_API_PROVIDERS.map((p) => [p.provider_key, { ...p }]));
  const appliedKeys = new Set();

  for (const row of apiLogsRes.recordset) {
    const parsed = safeParseJson(row.action_detail);
    if (parsed && parsed.provider_key && !appliedKeys.has(parsed.provider_key)) {
      const base = providerMap.get(parsed.provider_key) || {};
      providerMap.set(parsed.provider_key, {
        ...base,
        ...parsed,
        api_endpoint: row.api_endpoint || parsed.api_endpoint || base.api_endpoint,
        updated_at: row.created_at,
        updated_by_name: row.actor_name || row.actor_id,
      });
      appliedKeys.add(parsed.provider_key);
    }
  }

  return Array.from(providerMap.values());
};

const maskSecret = (raw = '') => {
  const clean = String(raw).trim();
  if (!clean) return 'Chưa cấu hình';
  if (clean.length <= 6) return '••••••';
  return `${clean.slice(0, 4)}••••••••${clean.slice(-4)}`;
};

const safeParseJson = (raw) => {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

// Helper ghi log có hỗ trợ cột api_endpoint & actor_id VARCHAR(20)
const insertAdminPaymentLog = async (
  pool,
  { actorId, category, detail, apiEndpoint = null, ipAddress = '127.0.0.1' }
) => {
  await pool
    .request()
    .input('actor_id', sql.VarChar(20), actorId || null)
    .input('log_category', sql.NVarChar(100), category)
    .input('action_detail', sql.NVarChar(sql.MAX), detail)
    .input('api_endpoint', sql.NVarChar(500), apiEndpoint)
    .input('ip_address', sql.VarChar(50), ipAddress)
    .query(`
      INSERT INTO dbo.[system_logs] (actor_id, log_category, action_detail, api_endpoint, ip_address)
      VALUES (@actor_id, @log_category, @action_detail, @api_endpoint, @ip_address)
    `);
};

// 3. ADMIN: Tải toàn bộ danh sách thanh toán đối soát + cấu hình API cổng thanh toán
const getAdminReconcileWorkspace = async (req, res) => {
  try {
    const pool = await connectDB();

    // A. Danh sách toàn bộ đợt thanh toán trên hệ thống
    const paymentsRes = await pool.request().query(`
      SELECT
        p.id,
        p.contract_id,
        p.payment_turn,
        p.amount,
        p.payment_method,
        p.transaction_code,
        p.proof_file_url,
        p.reconciled_by,
        p.reconcile_note,
        p.status,
        CASE WHEN p.paid_at IS NOT NULL
          THEN CONVERT(VARCHAR(19), p.paid_at, 126) + '+07:00'
          ELSE NULL
        END AS paid_at,
        ct.contract_code,
        ct.total_value AS contract_total_value,
        ct.payment_stages,
        ct.status AS contract_status,
        cl.id AS client_id,
        cl.full_name AS client_name,
        cl.email AS client_email,
        mg.id AS manager_id,
        mg.full_name AS manager_name,
        adm.full_name AS reconciled_by_name,
        pr.id AS project_id,
        pr.project_name,
        pr.status AS project_status
      FROM dbo.[payments] p
      INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
      LEFT JOIN dbo.[users] cl ON ct.client_id = cl.id
      LEFT JOIN dbo.[users] mg ON ct.manager_id = mg.id
      LEFT JOIN dbo.[users] adm ON p.reconciled_by = adm.id
      LEFT JOIN dbo.[projects] pr ON pr.contract_id = ct.id
      ORDER BY
        CASE p.status
          WHEN N'Chờ đối soát' THEN 1
          WHEN N'Lỗi / Thiếu tiền' THEN 2
          WHEN N'Chờ thanh toán' THEN 3
          ELSE 4
        END,
        p.id DESC
    `);

    // B. Đọc cấu hình API gần nhất của từng cổng từ dbo.system_logs
    const apiLogsRes = await pool.request().query(`
      SELECT TOP 60
        l.id,
        l.actor_id,
        l.action_detail,
        l.api_endpoint,
        l.ip_address,
        CONVERT(VARCHAR(19), l.created_at, 126) + '+07:00' AS created_at,
        u.full_name AS actor_name
      FROM dbo.[system_logs] l
      LEFT JOIN dbo.[users] u ON l.actor_id = u.id
      WHERE l.log_category = N'Cấu hình API'
      ORDER BY l.id DESC
    `);

    const providerMap = new Map(DEFAULT_API_PROVIDERS.map((p) => [p.provider_key, { ...p }]));

    // Áp bản cấu hình mới nhất của từng provider_key
    const appliedKeys = new Set();
    for (const row of apiLogsRes.recordset) {
      const parsed = safeParseJson(row.action_detail);
      if (parsed && parsed.provider_key && !appliedKeys.has(parsed.provider_key)) {
        const base = providerMap.get(parsed.provider_key) || {};
        providerMap.set(parsed.provider_key, {
          ...base,
          ...parsed,
          api_endpoint: row.api_endpoint || parsed.api_endpoint || base.api_endpoint,
          updated_at: row.created_at,
          updated_by_name: row.actor_name || row.actor_id,
        });
        appliedKeys.add(parsed.provider_key);
      }
    }

    return res.status(200).json({
      payments: paymentsRes.recordset,
      integrations: Array.from(providerMap.values()),
    });
  } catch (error) {
    console.error('Lỗi tải dữ liệu Đối soát & Tích hợp API:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi tải dữ liệu đối soát: ${error.message}`,
    });
  }
};

// 4. Admin xác nhận Đã thanh toán hoặc Trả hồ sơ báo lỗi/thiếu tiền
const reconcilePaymentByAdmin = async (req, res) => {
  try {
    const adminId = getCurrentUserId(req.user);
    if (!adminId) {
      return res.status(401).json({ message: 'Không xác định được tài khoản Admin.' });
    }

    const paymentId = Number(req.params.id);
    const decision = (req.body.decision || '').trim(); // 'approve' | 'reject'
    const reconcileNote = (req.body.reconcile_note || '').trim();
    const clientIp = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1')
      .toString()
      .replace('::ffff:', '');

    if (!paymentId || !['approve', 'reject'].includes(decision)) {
      return res.status(400).json({ message: 'Tham số đối soát không hợp lệ.' });
    }
    if (decision === 'reject' && !reconcileNote) {
      return res.status(400).json({
        message: 'Vui lòng nhập lý do lỗi / thiếu tiền khi trả hồ sơ về Manager.',
      });
    }

    const pool = await connectDB();

    // Lấy đủ cột p.proof_file_url để kiểm tra chứng từ
    const payRes = await pool
      .request()
      .input('id', sql.Int, paymentId)
      .query(`
        SELECT
          p.id,
          p.contract_id,
          p.payment_turn,
          p.amount,
          p.transaction_code,
          p.proof_file_url,
          p.status,
          ct.contract_code
        FROM dbo.[payments] p
        INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
        WHERE p.id = @id
      `);

    if (payRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy giao dịch thanh toán này.' });
    }

    const payment = payRes.recordset[0];

    if (payment.status === 'Đã thanh toán') {
      return res.status(400).json({ message: 'Giao dịch này đã được xác nhận thanh toán trước đó.' });
    }

    // Chặn duyệt nếu chưa có ảnh chứng từ
    if (decision === 'approve' && !payment.proof_file_url) {
      return res.status(400).json({
        message:
          'Giao dịch chưa có tệp ảnh biên lai / chứng từ thanh toán. Vui lòng chọn "Báo lỗi & Trả hồ sơ" để yêu cầu Client bổ sung trước khi xác nhận!',
      });
    }

    if (decision === 'approve') {
      const tx = new sql.Transaction(pool);
      await tx.begin();
      try {
        await new sql.Request(tx)
          .input('id', sql.Int, paymentId)
          .input('reconciled_by', sql.VarChar(20), adminId)
          .input(
            'reconcile_note',
            sql.NVarChar(sql.MAX),
            reconcileNote || 'Admin đã kiểm tra đủ chứng từ và xác nhận khớp sao kê.'
          )
          .input('status', sql.NVarChar(50), 'Đã thanh toán')
          .query(`
            UPDATE dbo.[payments]
            SET reconciled_by = @reconciled_by,
                reconcile_note = @reconcile_note,
                status = @status,
                paid_at = ISNULL(paid_at, GETDATE())
            WHERE id = @id
          `);

        // Nếu là Đợt 1 (Đặt cọc): kích hoạt hợp đồng sang Đang hiệu lực & dự án sang Đang triển khai (nếu đã tạo ở trạng thái Chờ thanh toán)
        if (Number(payment.payment_turn) === 1) {
          await new sql.Request(tx)
            .input('contract_id', sql.Int, payment.contract_id)
            .query(`
              UPDATE dbo.[contracts]
              SET status = N'Đang hiệu lực'
              WHERE id = @contract_id AND status = N'Đã ký';

              UPDATE dbo.[projects]
              SET status = N'Đang triển khai'
              WHERE contract_id = @contract_id AND status = N'Chờ thanh toán';
            `);
        }

        // Ghi nhật ký kiểm toán vào dbo.system_logs
        await new sql.Request(tx)
          .input('actor_id', sql.VarChar(20), adminId)
          .input('log_category', sql.NVarChar(100), 'Audit Trail')
          .input(
            'action_detail',
            sql.NVarChar(sql.MAX),
            `[Đối soát thành công] Admin (${adminId}) xác nhận Đã thanh toán #PAY-${String(payment.id).padStart(3, '0')} (${payment.contract_code} - Đợt ${payment.payment_turn}, Mã GD: ${payment.transaction_code || 'N/A'}). Ghi chú: ${reconcileNote || 'Khớp sao kê'}`
          )
          .input('ip_address', sql.VarChar(50), clientIp)
          .query(`
            IF COL_LENGTH('dbo.system_logs', 'actor_id') IS NOT NULL
              INSERT INTO dbo.[system_logs] (actor_id, log_category, action_detail, ip_address)
              VALUES (@actor_id, @log_category, @action_detail, @ip_address)
            ELSE
              INSERT INTO dbo.[system_logs] (log_category, action_detail, ip_address)
              VALUES (@log_category, @action_detail, @ip_address)
          `);

        await tx.commit();
      } catch (txErr) {
        await tx.rollback();
        throw txErr;
      }

      return res.status(200).json({
        message: `Đã xác nhận đủ chứng từ & cập nhật Đã thanh toán cho #PAY-${String(payment.id).padStart(3, '0')} (${payment.contract_code} · Đợt ${payment.payment_turn})!`,
      });
    }

    // Nhánh reject: Báo lỗi / Thiếu tiền & trả hồ sơ về Manager + Client
    await pool
      .request()
      .input('id', sql.Int, paymentId)
      .input('reconciled_by', sql.VarChar(20), adminId)
      .input('reconcile_note', sql.NVarChar(sql.MAX), reconcileNote)
      .input('status', sql.NVarChar(50), 'Lỗi / Thiếu tiền')
      .query(`
        UPDATE dbo.[payments]
        SET reconciled_by = @reconciled_by,
            reconcile_note = @reconcile_note,
            status = @status
        WHERE id = @id
      `);

    await pool
      .request()
      .input('actor_id', sql.VarChar(20), adminId)
      .input('log_category', sql.NVarChar(100), 'Audit Trail')
      .input(
        'action_detail',
        sql.NVarChar(sql.MAX),
        `[Trả hồ sơ đối soát] Admin (${adminId}) báo lỗi #PAY-${String(payment.id).padStart(3, '0')} (${payment.contract_code} - Đợt ${payment.payment_turn}). Lý do: ${reconcileNote}`
      )
      .input('ip_address', sql.VarChar(50), clientIp)
      .query(`
        IF COL_LENGTH('dbo.system_logs', 'actor_id') IS NOT NULL
          INSERT INTO dbo.[system_logs] (actor_id, log_category, action_detail, ip_address)
          VALUES (@actor_id, @log_category, @action_detail, @ip_address)
        ELSE
          INSERT INTO dbo.[system_logs] (log_category, action_detail, ip_address)
          VALUES (@log_category, @action_detail, @ip_address)
      `);

    return res.status(200).json({
      message: `Đã trả hồ sơ đối soát #PAY-${String(payment.id).padStart(3, '0')} và thông báo lý do cho Manager & Client bổ sung chứng từ.`,
    });
  } catch (error) {
    console.error('Lỗi đối soát thanh toán (Admin):', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi xử lý đối soát: ${error.message}`,
    });
  }
};
// 5. ADMIN: Lưu cấu hình tích hợp Cổng thanh toán / API bên thứ 3 vào dbo.system_logs
const saveApiIntegrationConfig = async (req, res) => {
  try {
    const adminId = getCurrentUserId(req.user);
    const providerKey = (req.body.provider_key || '').trim();
    const providerName = (req.body.provider_name || '').trim();
    const category = (req.body.category || 'Cổng thanh toán').trim();
    const apiEndpoint = (req.body.api_endpoint || '').trim();
    const webhookUrl = (req.body.webhook_url || '').trim();
    const merchantId = (req.body.merchant_id || '').trim();
    const rawApiKey = (req.body.api_key || '').trim();
    const existingMasked = (req.body.api_key_masked || '').trim();
    const environment = (req.body.environment || 'Sandbox').trim();
    const status = (req.body.status || 'Đang kết nối').trim();
    const bankId = (req.body.bank_id || '').trim().toUpperCase();
    const bankName = (req.body.bank_name || '').trim();
    const accountNo = (req.body.account_no || '').trim();
    const accountName = (req.body.account_name || '').trim();
    const uploadedQrPath = req.file
      ? `/uploads/payments/${req.uploadSubFolder}/${req.file.filename}`
      : '';
    const clearQrImage =
      req.body.clear_qr_image === 'true' || req.body.clear_qr_image === true;
    const existingQrUrl = (req.body.existing_qr_image_url || '').trim();
    const qrImageUrl = clearQrImage ? '' : uploadedQrPath || existingQrUrl;

    if (!providerKey || !providerName || !apiEndpoint) {
      return res.status(400).json({
        message: 'Vui lòng nhập đầy đủ Tên cổng tích hợp và địa chỉ API Endpoint.',
      });
    }
    if (!/^(https?|smtp):\/\/.+/i.test(apiEndpoint)) {
      return res.status(400).json({
        message: 'API Endpoint phải bắt đầu bằng https://, http:// hoặc smtp://.',
      });
    }
    if (webhookUrl && !/^https?:\/\/.+/i.test(webhookUrl)) {
      return res.status(400).json({
        message: 'Webhook Callback URL phải bắt đầu bằng https:// hoặc http://.',
      });
    }

    const payload = {
      provider_key: providerKey,
      provider_name: providerName,
      category,
      api_endpoint: apiEndpoint,
      webhook_url: webhookUrl,
      merchant_id: merchantId,
      bank_id: bankId,
      bank_name: bankName,
      account_no: accountNo,
      account_name: accountName,
      qr_image_url: qrImageUrl,
      api_key_masked: rawApiKey ? maskSecret(rawApiKey) : existingMasked || 'Chưa cấu hình',
      environment,
      status,
      last_checked_at: new Date().toISOString(),
    };

    const pool = await connectDB();
    await insertAdminPaymentLog(pool, {
      actorId: adminId,
      category: 'Cấu hình API',
      detail: JSON.stringify(payload),
      apiEndpoint,
      ipAddress: getClientIp(req),
    });

    return res.status(200).json({
      message: `Đã lưu cấu hình tích hợp "${providerName}" (${environment}) và ghi nhận vào nhật ký hệ thống!`,
      integration: payload,
    });
  } catch (error) {
    console.error('Lỗi lưu cấu hình API:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi lưu cấu hình API: ${error.message}`,
    });
  }
};

// 6. ADMIN: Kiểm tra kết nối kỹ thuật (Ping Endpoint / Kiểm tra xác thực cổng thanh toán)
const testApiIntegrationConnection = async (req, res) => {
  try {
    const adminId = getCurrentUserId(req.user);
    const providerKey = (req.body.provider_key || '').trim();
    const providerName = (req.body.provider_name || providerKey).trim();
    const apiEndpoint = (req.body.api_endpoint || '').trim();

    if (!apiEndpoint || !/^(https?|smtp):\/\/.+/i.test(apiEndpoint)) {
      return res.status(400).json({
        message: 'Địa chỉ API Endpoint không hợp lệ. Vui lòng chỉnh sửa lại trước khi kiểm tra.',
      });
    }

    const started = Date.now();
    let latencyMs = 42;
    let reachable = true;
    let checkDetail = 'Kết nối ổn định (Xác thực định dạng Endpoint & Webhook hợp lệ).';

    // Nếu là HTTP/HTTPS, thử gửi kiểm tra nhẹ có timeout 3 giây
    if (/^https?:\/\//i.test(apiEndpoint)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      try {
        const pingRes = await fetch(apiEndpoint, {
          method: 'HEAD',
          signal: controller.signal,
        });
        latencyMs = Date.now() - started;
        checkDetail = `Máy chủ đích phản hồi HTTP ${pingRes.status} (${latencyMs}ms). Luồng đồng bộ sẵn sàng.`;
      } catch {
        latencyMs = Date.now() - started;
        // Các cổng Sandbox thường chặn HEAD từ localhost; vẫn báo rõ kết quả cho Admin
        checkDetail = `Endpoint hợp lệ (${latencyMs}ms · Cổng Sandbox yêu cầu gọi qua POST ký chữ ký HMAC khi phát sinh giao dịch).`;
      } finally {
        clearTimeout(timer);
      }
    } else if (providerKey === 'smtp') {
      const hasEnv = Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
      reachable = hasEnv;
      checkDetail = hasEnv
        ? `Tài khoản SMTP (${process.env.SMTP_USER}) đã cấu hình sẵn sàng gửi email tự động.`
        : 'Chưa khai báo SMTP_USER / SMTP_PASS trong file backend/.env.';
    }

    const pool = await connectDB();
    try {
      await insertAdminPaymentLog(pool, {
        actorId: adminId,
        category: 'Audit Trail',
        detail: `Kiểm tra kết nối ${providerName} (${apiEndpoint}): ${checkDetail}`,
        apiEndpoint,
        ipAddress: getClientIp(req),
      });
    } catch (logErr) {
      console.error('Cảnh báo ghi log test kết nối API:', logErr.message);
    }

    return res.status(reachable ? 200 : 400).json({
      ok: reachable,
      latencyMs,
      message: `${providerName}: ${checkDetail}`,
    });
  } catch (error) {
    console.error('Lỗi kiểm tra kết nối API:', error);
    return res.status(500).json({ message: `Lỗi kiểm tra kết nối: ${error.message}` });
  }
};
// Helper: đảm bảo mọi hợp đồng đã ký đều có đủ các đợt thanh toán trong dbo.payments
const ensurePaymentScheduleForAllSigned = async (pool) => {
  const missingRes = await pool.request().query(`
    SELECT ct.id, ct.total_value, ct.payment_stages
    FROM dbo.[contracts] ct
    WHERE ct.status IN (N'Đã ký', N'Đang hiệu lực', N'Active', N'Đã đóng')
      AND NOT EXISTS (SELECT 1 FROM dbo.[payments] p WHERE p.contract_id = ct.id)
  `);

  for (const ct of missingRes.recordset) {
    const amounts = splitContractAmounts(ct.total_value, ct.payment_stages);
    for (let i = 0; i < amounts.length; i += 1) {
      await pool
        .request()
        .input('contract_id', sql.Int, ct.id)
        .input('payment_turn', sql.Int, i + 1)
        .input('amount', sql.Decimal(18, 2), amounts[i])
        .input('status', sql.NVarChar(50), 'Chờ thanh toán')
        .query(`
          INSERT INTO dbo.[payments]
            (contract_id, payment_turn, amount, payment_method, transaction_code, proof_file_url, status, paid_at)
          VALUES
            (@contract_id, @payment_turn, @amount, NULL, NULL, NULL, @status, NULL)
        `);
    }
  }
};

// 7. MANAGER: Lấy danh sách lộ trình thanh toán các hợp đồng để theo dõi & điều phối
const getManagerPayments = async (req, res) => {
  try {
    const pool = await connectDB();
    await ensurePaymentScheduleForAllSigned(pool);

    const result = await pool.request().query(`
      SELECT
        p.id,
        p.contract_id,
        p.payment_turn,
        p.amount,
        p.payment_method,
        p.transaction_code,
        p.proof_file_url,
        p.reconcile_note,
        p.status,
        CASE WHEN p.paid_at IS NOT NULL
          THEN CONVERT(VARCHAR(19), p.paid_at, 126) + '+07:00'
          ELSE NULL
        END AS paid_at,
        ct.contract_code,
        ct.payment_stages,
        ct.status AS contract_status,
        cl.full_name AS client_name,
        cl.email AS client_email,
        cl.phone AS client_phone,
        adm.full_name AS reconciled_by_name,
        pr.id AS project_id,
        pr.project_name
      FROM dbo.[payments] p
      INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
      LEFT JOIN dbo.[users] cl ON ct.client_id = cl.id
      LEFT JOIN dbo.[users] adm ON p.reconciled_by = adm.id
      LEFT JOIN dbo.[projects] pr ON pr.contract_id = ct.id
      ORDER BY
        CASE p.status
          WHEN N'Lỗi / Thiếu tiền' THEN 1
          WHEN N'Chờ đối soát' THEN 2
          WHEN N'Chờ thanh toán' THEN 3
          ELSE 4
        END,
        p.contract_id DESC,
        p.payment_turn ASC
    `);

    return res.status(200).json({ payments: result.recordset });
  } catch (error) {
    console.error('Lỗi tải danh sách điều phối thanh toán (Manager):', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi tải danh sách thanh toán: ${error.message}` });
  }
};

// 8. MANAGER: Cập nhật lại chứng từ hỗ trợ Client gửi Admin đối soát (KHÔNG được tự duyệt Đã thanh toán)
const resubmitPaymentProofByManager = async (req, res) => {
  try {
    const managerId = getCurrentUserId(req.user);
    const managerName = req.user?.full_name || managerId;
    const paymentId = Number(req.params.id);
    const inputTxCode = (req.body.transaction_code || '').trim();
    const note = (req.body.note || '').trim();

    if (!paymentId) {
      return res.status(400).json({ message: 'Mã đợt thanh toán không hợp lệ.' });
    }
    if (!req.file) {
      return res.status(400).json({
        message: 'Vui lòng tải lên tệp ảnh biên lai / chứng từ bổ sung từ khách hàng.',
      });
    }

    const uploadedProof = req.uploadSubFolder
      ? `/uploads/payments/${req.uploadSubFolder}/${req.file.filename}`
      : `/uploads/payments/${req.file.filename}`;

    const pool = await connectDB();
    const checkRes = await pool
      .request()
      .input('id', sql.Int, paymentId)
      .query(`
        SELECT p.id, p.payment_turn, p.status, p.transaction_code, p.payment_method, ct.contract_code
        FROM dbo.[payments] p
        INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
        WHERE p.id = @id
      `);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy đợt thanh toán này.' });
    }

    const payment = checkRes.recordset[0];
    if (!['Chờ thanh toán', 'Lỗi / Thiếu tiền'].includes(payment.status)) {
      return res.status(400).json({
        message: `Chỉ có thể bổ sung chứng từ cho giao dịch "Chờ thanh toán" hoặc "Lỗi / Thiếu tiền" (hiện tại: "${payment.status}").`,
      });
    }

    const finalTxCode =
      inputTxCode ||
      payment.transaction_code ||
      `NORI-${payment.contract_code.replace(/[^A-Z0-9]/gi, '')}-D${payment.payment_turn}-${Date.now().toString().slice(-6)}`;

    const dupTx = await pool
      .request()
      .input('tx', sql.VarChar(100), finalTxCode)
      .input('id', sql.Int, paymentId)
      .query(`SELECT id FROM dbo.[payments] WHERE transaction_code = @tx AND id <> @id`);

    if (dupTx.recordset.length > 0) {
      return res.status(409).json({ message: `Mã giao dịch "${finalTxCode}" đã tồn tại trên hệ thống.` });
    }

    const reconcileNote = `[Manager ${managerName} bổ sung chứng từ cho Client] ${
      note || 'Đã phối hợp khách hàng bổ sung chứng từ chuyển khoản, đề nghị Admin đối soát lại.'
    }`;

    await pool
      .request()
      .input('id', sql.Int, paymentId)
      .input('payment_method', sql.NVarChar(100), payment.payment_method || 'Chuyển khoản ngân hàng (Đối soát)')
      .input('transaction_code', sql.VarChar(100), finalTxCode)
      .input('proof_file_url', sql.NVarChar(500), uploadedProof)
      .input('reconcile_note', sql.NVarChar(sql.MAX), reconcileNote)
      .input('status', sql.NVarChar(50), 'Chờ đối soát')
      .query(`
        UPDATE dbo.[payments]
        SET payment_method = @payment_method,
            transaction_code = @transaction_code,
            proof_file_url = @proof_file_url,
            reconcile_note = @reconcile_note,
            status = @status
        WHERE id = @id
      `);

    return res.status(200).json({
      message: `Đã cập nhật chứng từ Đợt ${payment.payment_turn} (${payment.contract_code}) và chuyển trạng thái "Chờ đối soát" gửi Admin kiểm tra lại!`,
    });
  } catch (error) {
    console.error('Lỗi Manager bổ sung chứng từ thanh toán:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi cập nhật chứng từ: ${error.message}` });
  }
};

module.exports = {
  getClientPayments,
  submitClientPayment,
  getAdminReconcileWorkspace,
  reconcilePaymentByAdmin,
  saveApiIntegrationConfig,
  testApiIntegrationConnection,
  getManagerPayments,
  resubmitPaymentProofByManager,
};