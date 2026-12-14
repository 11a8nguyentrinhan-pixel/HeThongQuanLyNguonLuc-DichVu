const db = require('../config/db');
const sql = db.sql;
const getPool = db.connectDB || db.getPool;

const getUserId = (req) =>
  String(req.user?.id || req.user?.userId || req.user?.user_id || '').trim();

// 1. Lấy danh sách gói sản phẩm đã đạt QA nội bộ của Client
const getClientDeliverables = async (req, res) => {
  try {
    const clientId = getUserId(req);
    if (!clientId) {
      return res.status(401).json({ message: 'Không xác định được tài khoản Client từ token.' });
    }

    const pool = await getPool();

    const delivResult = await pool
      .request()
      .input('client_id', sql.VarChar(20), clientId)
      .query(`
        SELECT
          d.id,
          d.task_id,
          d.file_url,
          d.security_checked,
          d.qa_status,
          d.manager_comment,
          d.source_code_url,
          d.submitted_at,
          t.task_name,
          t.criteria AS task_criteria,
          t.status AS task_status,
          p.id AS project_id,
          p.project_name,
          p.status AS project_status,
          c.id AS contract_id,
          c.contract_code,
          c.total_value,
          ISNULL(c.max_free_revisions, 3) AS max_free_revisions,
          mgr.full_name AS manager_name,
          mem.full_name AS member_name
        FROM dbo.deliverables d
        INNER JOIN dbo.tasks t ON d.task_id = t.id
        INNER JOIN dbo.projects p ON t.project_id = p.id
        INNER JOIN dbo.contracts c ON p.contract_id = c.id
        LEFT JOIN dbo.users mgr ON p.manager_id = mgr.id
        LEFT JOIN dbo.users mem ON t.member_id = mem.id
        WHERE c.client_id = @client_id
          AND d.qa_status IN (N'Đạt', N'Đã duyệt')
        ORDER BY d.submitted_at DESC, d.id DESC
      `);

    const deliverables = delivResult.recordset;

    if (deliverables.length === 0) {
      return res.json({ data: [] });
    }

    // Kiểm tra xem bảng dbo.feedbacks có cột sub_quote_id không để tránh lỗi SQL
    const colCheck = await pool.request().query(`
      SELECT COL_LENGTH('dbo.feedbacks', 'sub_quote_id') AS has_sub_quote
    `);
    const hasSubQuote = colCheck.recordset[0]?.has_sub_quote !== null;

    const fbQuery = hasSubQuote
      ? `
        SELECT
          f.id,
          f.deliverable_id,
          f.feedback_type,
          f.revision_count,
          f.[content],
          f.sub_quote_id,
          f.status,
          f.created_at,
          q.version_number AS sub_quote_version,
          q.total_amount AS sub_quote_amount,
          q.status AS sub_quote_status
        FROM dbo.feedbacks f
        LEFT JOIN dbo.quotations q ON f.sub_quote_id = q.id
        WHERE f.client_id = @client_id
        ORDER BY f.created_at DESC, f.id DESC
      `
      : `
        SELECT
          f.id,
          f.deliverable_id,
          f.feedback_type,
          f.revision_count,
          f.[content],
          NULL AS sub_quote_id,
          f.status,
          f.created_at,
          NULL AS sub_quote_version,
          NULL AS sub_quote_amount,
          NULL AS sub_quote_status
        FROM dbo.feedbacks f
        WHERE f.client_id = @client_id
        ORDER BY f.created_at DESC, f.id DESC
      `;

    const fbResult = await pool
      .request()
      .input('client_id', sql.VarChar(20), clientId)
      .query(fbQuery);

    const payResult = await pool
      .request()
      .input('client_id', sql.VarChar(20), clientId)
      .query(`
        SELECT
          c.id AS contract_id,
          c.total_value,
          ISNULL(SUM(CASE WHEN pay.status = N'Đã thanh toán' THEN pay.amount ELSE 0 END), 0) AS paid_amount,
          SUM(CASE WHEN pay.status <> N'Đã thanh toán' THEN 1 ELSE 0 END) AS unpaid_turns,
          COUNT(pay.id) AS total_turns
        FROM dbo.contracts c
        LEFT JOIN dbo.payments pay ON pay.contract_id = c.id
        WHERE c.client_id = @client_id
        GROUP BY c.id, c.total_value
      `);

    const paymentMap = new Map();
    for (const row of payResult.recordset) {
      const totalVal = Number(row.total_value || 0);
      const paidVal = Number(row.paid_amount || 0);
      const remainingVal = Math.max(0, totalVal - paidVal);
      const isFullyPaid =
        (Number(row.total_turns || 0) > 0 && Number(row.unpaid_turns || 0) === 0) ||
        (totalVal > 0 && paidVal >= totalVal);

      paymentMap.set(row.contract_id, {
        total_value: totalVal,
        paid_amount: paidVal,
        remaining_amount: remainingVal,
        unpaid_turns: Number(row.unpaid_turns || 0),
        is_fully_paid: isFullyPaid,
      });
    }

    const fbMap = new Map();
    for (const fb of fbResult.recordset) {
      if (!fbMap.has(fb.deliverable_id)) fbMap.set(fb.deliverable_id, []);
      fbMap.get(fb.deliverable_id).push(fb);
    }

    const enriched = deliverables.map((item) => {
      const feedbacks = fbMap.get(item.id) || [];
      const revisionUsed = feedbacks.filter(
        (f) => f.feedback_type === 'Báo lỗi / Điều chỉnh'
      ).length;
      const isAccepted = feedbacks.some((f) => f.feedback_type === 'Nghiệm thu');
      const paymentInfo = paymentMap.get(item.contract_id) || {
        total_value: Number(item.total_value || 0),
        paid_amount: 0,
        remaining_amount: Number(item.total_value || 0),
        unpaid_turns: 1,
        is_fully_paid: false,
      };

      const canDownloadSource = isAccepted && paymentInfo.is_fully_paid;

      return {
        ...item,
        source_code_url: canDownloadSource ? item.source_code_url : null,
        has_source_code: Boolean(item.source_code_url),
        revision_used: revisionUsed,
        is_accepted: isAccepted,
        can_download_source: canDownloadSource,
        payment_summary: paymentInfo,
        feedbacks,
      };
    });

    return res.json({ data: enriched });
  } catch (err) {
    console.error('getClientDeliverables error:', err);
    return res.status(500).json({
      message: `Lỗi tải bàn giao: ${err.message}`,
    });
  }
};

// 2. Client gửi phản hồi kiểm thử
const submitClientFeedback = async (req, res) => {
  try {
    const clientId = getUserId(req);
    const deliverableId = Number(req.params.id);
    const { feedback_type, content } = req.body;

    if (!deliverableId || Number.isNaN(deliverableId)) {
      return res.status(400).json({ message: 'Mã sản phẩm bàn giao không hợp lệ.' });
    }
    if (!content || !content.trim()) {
      return res.status(400).json({ message: 'Vui lòng nhập nội dung phản hồi chi tiết.' });
    }

    const allowedTypes = ['Báo lỗi / Điều chỉnh', 'Tính năng mới'];
    if (!allowedTypes.includes(feedback_type)) {
      return res.status(400).json({ message: 'Loại phản hồi không hợp lệ.' });
    }

    const pool = await getPool();

    const checkRes = await pool
      .request()
      .input('deliverable_id', sql.Int, deliverableId)
      .input('client_id', sql.VarChar(20), clientId)
      .query(`
        SELECT
          d.id,
          ISNULL(c.max_free_revisions, 3) AS max_free_revisions
        FROM dbo.deliverables d
        INNER JOIN dbo.tasks t ON d.task_id = t.id
        INNER JOIN dbo.projects p ON t.project_id = p.id
        INNER JOIN dbo.contracts c ON p.contract_id = c.id
        WHERE d.id = @deliverable_id AND c.client_id = @client_id
      `);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy gói sản phẩm bàn giao.' });
    }

    const { max_free_revisions } = checkRes.recordset[0];

    const countRes = await pool
      .request()
      .input('deliverable_id', sql.Int, deliverableId)
      .query(`
        SELECT COUNT(*) AS cnt
        FROM dbo.feedbacks
        WHERE deliverable_id = @deliverable_id
          AND feedback_type = N'Báo lỗi / Điều chỉnh'
      `);

    const currentRev = Number(countRes.recordset[0]?.cnt || 0);
    const nextRevisionCount =
      feedback_type === 'Báo lỗi / Điều chỉnh' ? currentRev + 1 : currentRev;

    const isOverLimit =
      feedback_type === 'Tính năng mới' || nextRevisionCount > Number(max_free_revisions);

    const statusValue = isOverLimit ? 'Chờ duyệt phụ lục' : 'Mới gửi';

    const insertRes = await pool
      .request()
      .input('deliverable_id', sql.Int, deliverableId)
      .input('client_id', sql.VarChar(20), clientId)
      .input('feedback_type', sql.NVarChar(100), feedback_type)
      .input('revision_count', sql.Int, nextRevisionCount)
      .input('content', sql.NVarChar(sql.MAX), content.trim())
      .input('status', sql.NVarChar(100), statusValue)
      .query(`
        INSERT INTO dbo.feedbacks (
          deliverable_id, client_id, feedback_type, revision_count, [content], status, created_at
        )
        OUTPUT INSERTED.*
        VALUES (
          @deliverable_id, @client_id, @feedback_type, @revision_count, @content, @status, GETDATE()
        )
      `);

    return res.status(201).json({
      message: isOverLimit
        ? 'Yêu cầu đã vượt giới hạn miễn phí / thuộc tính năng mới và đã chuyển sang Manager lập báo giá phụ lục.'
        : `Đã gửi phản hồi chỉnh sửa miễn phí (Lần ${nextRevisionCount}/${max_free_revisions}) tới Manager.`,
      data: insertRes.recordset[0],
      is_over_limit: isOverLimit,
    });
  } catch (err) {
    console.error('submitClientFeedback error:', err);
    return res.status(500).json({ message: `Lỗi gửi phản hồi: ${err.message}` });
  }
};

// 3. Client xác nhận nghiệm thu sản phẩm bàn giao
const confirmClientAcceptance = async (req, res) => {
  try {
    const clientId = getUserId(req);
    const deliverableId = Number(req.params.id);
    const { note } = req.body;

    if (!deliverableId || Number.isNaN(deliverableId)) {
      return res.status(400).json({ message: 'Mã sản phẩm bàn giao không hợp lệ.' });
    }

    const pool = await getPool();

    const checkRes = await pool
      .request()
      .input('deliverable_id', sql.Int, deliverableId)
      .input('client_id', sql.VarChar(20), clientId)
      .query(`
        SELECT
          d.id,
          d.source_code_url,
          c.id AS contract_id,
          c.total_value
        FROM dbo.deliverables d
        INNER JOIN dbo.tasks t ON d.task_id = t.id
        INNER JOIN dbo.projects p ON t.project_id = p.id
        INNER JOIN dbo.contracts c ON p.contract_id = c.id
        WHERE d.id = @deliverable_id AND c.client_id = @client_id
      `);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy gói sản phẩm bàn giao.' });
    }

    const row = checkRes.recordset[0];

    const existedRes = await pool
      .request()
      .input('deliverable_id', sql.Int, deliverableId)
      .query(`
        SELECT TOP 1 id FROM dbo.feedbacks
        WHERE deliverable_id = @deliverable_id AND feedback_type = N'Nghiệm thu'
      `);

    if (existedRes.recordset.length > 0) {
      return res.status(400).json({ message: 'Sản phẩm này đã được bạn xác nhận nghiệm thu trước đó.' });
    }

    const contentText =
      (note && note.trim()) ||
      'Khách hàng đã kiểm thử đạt tiêu chí và xác nhận nghiệm thu sản phẩm bàn giao.';

    await pool
      .request()
      .input('deliverable_id', sql.Int, deliverableId)
      .input('client_id', sql.VarChar(20), clientId)
      .input('content', sql.NVarChar(sql.MAX), contentText)
      .query(`
        INSERT INTO dbo.feedbacks (
          deliverable_id, client_id, feedback_type, revision_count, [content], status, created_at
        )
        VALUES (
          @deliverable_id, @client_id, N'Nghiệm thu', 0, @content, N'Hoàn tất', GETDATE()
        )
      `);

    const payRes = await pool
      .request()
      .input('contract_id', sql.Int, row.contract_id)
      .query(`
        SELECT
          ISNULL(SUM(CASE WHEN status = N'Đã thanh toán' THEN amount ELSE 0 END), 0) AS paid_amount,
          SUM(CASE WHEN status <> N'Đã thanh toán' THEN 1 ELSE 0 END) AS unpaid_turns,
          COUNT(*) AS total_turns
        FROM dbo.payments
        WHERE contract_id = @contract_id
      `);

    const pInfo = payRes.recordset[0] || {};
    const isFullyPaid =
      (Number(pInfo.total_turns || 0) > 0 && Number(pInfo.unpaid_turns || 0) === 0) ||
      Number(pInfo.paid_amount || 0) >= Number(row.total_value || 0);

    return res.json({
      message: isFullyPaid
        ? 'Xác nhận nghiệm thu thành công! Bạn đã tất toán đủ công nợ và có thể tải mã nguồn bàn giao.'
        : 'Xác nhận nghiệm thu thành công! Vui lòng thanh toán công nợ đợt cuối tại mục Thanh toán để mở khóa tải mã nguồn.',
      is_fully_paid: isFullyPaid,
    });
  } catch (err) {
    console.error('confirmClientAcceptance error:', err);
    return res.status(500).json({ message: `Lỗi xác nhận nghiệm thu: ${err.message}` });
  }
};

module.exports = {
  getClientDeliverables,
  submitClientFeedback,
  confirmClientAcceptance,
};