const { sql, connectDB } = require('../config/db');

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

    return res.status(200).json({
      contracts: contractsRes.recordset,
      payments: paymentsRes.recordset,
    });
  } catch (error) {
    console.error('Lỗi tải dữ liệu thanh toán Client:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi tải lịch sử thanh toán: ${error.message}`,
    });
  }
};

// 2. Client thực hiện thanh toán 1 đợt (qua Cổng TT tự động xác nhận hoặc Chuyển khoản chờ đối soát)
const submitClientPayment = async (req, res) => {
  try {
    const clientId = getCurrentUserId(req.user);
    const paymentId = Number(req.params.id);

    const paymentMethod = (req.body.payment_method || '').trim();
    const mode = (req.body.mode || 'gateway').trim(); // 'gateway' | 'manual_reconcile'
    const inputTxCode = (req.body.transaction_code || '').trim();
    const clientNote = (req.body.client_note || '').trim();
    const uploadedProof = req.file
      ? `/uploads/payments/${req.uploadSubFolder}/${req.file.filename}`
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
    if (mode === 'manual_reconcile' && !uploadedProof && !inputTxCode) {
      return res.status(400).json({
        message: 'Khi gửi yêu cầu đối soát thủ công, vui lòng nhập Mã giao dịch hoặc tải ảnh biên lai chuyển khoản.',
      });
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
      return res.status(404).json({ message: 'Không tìm thấy đợt thanh toán thuộc tài khoản của bạn.' });
    }

    const payment = checkRes.recordset[0];
    if (payment.status === 'Đã thanh toán') {
      return res.status(400).json({ message: 'Đợt thanh toán này đã hoàn tất trước đó.' });
    }

    // Yêu cầu thanh toán theo đúng thứ tự đợt (đợt trước phải xong hoặc đang chờ đối soát)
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

    // Sinh mã giao dịch tự động nếu Client chọn xác nhận qua Cổng TT mà không gõ tay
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

    const finalProofUrl = uploadedProof || payment.proof_file_url || null;

    if (mode === 'gateway') {
      // Cổng thanh toán điện tử xác nhận thành công tức thì
      const tx = new sql.Transaction(pool);
      await tx.begin();
      try {
        await new sql.Request(tx)
          .input('id', sql.Int, paymentId)
          .input('payment_method', sql.NVarChar(100), paymentMethod)
          .input('transaction_code', sql.VarChar(100), finalTxCode)
          .input('proof_file_url', sql.NVarChar(500), finalProofUrl)
          .input('status', sql.NVarChar(50), 'Đã thanh toán')
          .query(`
            UPDATE dbo.[payments]
            SET payment_method = @payment_method,
                transaction_code = @transaction_code,
                proof_file_url = @proof_file_url,
                reconcile_note = NULL,
                status = @status,
                paid_at = GETDATE()
            WHERE id = @id
          `);

        // Nếu là đợt 1 (Cọc): tự động kích hoạt hợp đồng sang 'Đang hiệu lực' & dự án sang 'Đang triển khai' (nếu đang chờ thanh toán)
        if (payment.payment_turn === 1) {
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

        await tx.commit();
      } catch (txErr) {
        await tx.rollback();
        throw txErr;
      }

      return res.status(200).json({
        message: `Thanh toán Đợt ${payment.payment_turn} (${payment.contract_code}) thành công! Mã GD: ${finalTxCode}.`,
        transaction_code: finalTxCode,
      });
    }

    // Nhánh gửi chứng từ / yêu cầu hỗ trợ đối soát cho Manager & Admin (không cần thanh toán lặp lại)
    await pool
      .request()
      .input('id', sql.Int, paymentId)
      .input('payment_method', sql.NVarChar(100), paymentMethod)
      .input('transaction_code', sql.VarChar(100), finalTxCode)
      .input('proof_file_url', sql.NVarChar(500), finalProofUrl)
      .input('reconcile_note', sql.NVarChar(sql.MAX), clientNote || 'Khách hàng gửi chứng từ yêu cầu đối soát giao dịch.')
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
      message: `Đã gửi chứng từ hỗ trợ đối soát Đợt ${payment.payment_turn} (Mã GD: ${finalTxCode}). Admin sẽ đối chiếu sao kê và xác nhận mà bạn không cần chuyển khoản lại!`,
    });
  } catch (error) {
    console.error('Lỗi thanh toán / gửi đối soát Client:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi xử lý thanh toán: ${error.message}`,
    });
  }
};

module.exports = {
  getClientPayments,
  submitClientPayment,
};