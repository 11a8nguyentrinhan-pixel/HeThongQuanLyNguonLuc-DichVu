const { sql, connectDB } = require('../config/db');

const getCurrentUserId = (user) => {
  const raw = user?.id ?? user?.user_id ?? user?.userId;
  return raw ? String(raw).trim() : null;
};

const safeParseJsonArray = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

// 1. Tải toàn bộ dữ liệu tab Kiểm duyệt QA, Phản hồi Client & Điều kiện Đóng dự án
const getManagerQaWorkspace = async (req, res) => {
  try {
    const pool = await connectDB();

    // A. Danh sách bài nộp sản phẩm từ Member (dbo.deliverables)
    const deliverablesRes = await pool.request().query(`
      SELECT
        d.id,
        d.task_id,
        d.file_url,
        d.security_checked,
        d.qa_status,
        d.manager_comment,
        d.source_code_url,
        d.reviewed_by,
        CONVERT(VARCHAR(19), d.submitted_at, 126) + '+07:00' AS submitted_at,
        t.task_name,
        t.description AS task_description,
        t.criteria AS task_criteria,
        t.priority AS task_priority,
        CONVERT(VARCHAR(10), t.due_date, 23) AS due_date,
        t.status AS task_status,
        t.member_id,
        mb.full_name AS member_name,
        mb.email AS member_email,
        rv.full_name AS reviewer_name,
        p.id AS project_id,
        p.project_name,
        ct.contract_code,
        c.full_name AS client_name
      FROM dbo.[deliverables] d
      INNER JOIN dbo.[tasks] t ON d.task_id = t.id
      INNER JOIN dbo.[projects] p ON t.project_id = p.id
      INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
      LEFT JOIN dbo.[users] mb ON t.member_id = mb.id
      LEFT JOIN dbo.[users] rv ON d.reviewed_by = rv.id
      LEFT JOIN dbo.[users] c ON ct.client_id = c.id
      ORDER BY
        CASE d.qa_status
          WHEN N'Chờ duyệt' THEN 1
          WHEN N'Trả lại sửa' THEN 2
          WHEN N'Chưa đạt' THEN 2
          ELSE 3
        END,
        d.id DESC
    `);

    // B. Danh sách phản hồi kiểm thử / phát sinh từ Client (dbo.feedbacks)
    const feedbacksRes = await pool.request().query(`
      SELECT
        f.id,
        f.deliverable_id,
        f.client_id,
        f.feedback_type,
        ISNULL(f.revision_count, 0) AS revision_count,
        f.content,
        f.sub_quote_id,
        f.status,
        CONVERT(VARCHAR(19), f.created_at, 126) + '+07:00' AS created_at,
        c.full_name AS client_name,
        d.task_id,
        d.file_url AS deliverable_file_url,
        t.task_name,
        t.status AS task_status,
        p.id AS project_id,
        p.project_name,
        ct.contract_code,
        ISNULL(ct.max_free_revisions, 3) AS max_free_revisions
      FROM dbo.[feedbacks] f
      INNER JOIN dbo.[deliverables] d ON f.deliverable_id = d.id
      INNER JOIN dbo.[tasks] t ON d.task_id = t.id
      INNER JOIN dbo.[projects] p ON t.project_id = p.id
      INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
      LEFT JOIN dbo.[users] c ON f.client_id = c.id
      ORDER BY
        CASE f.status
          WHEN N'Mới gửi' THEN 1
          WHEN N'Đang sửa' THEN 2
          WHEN N'Chờ duyệt phụ lục' THEN 3
          ELSE 4
        END,
        f.id DESC
    `);

    // C. Tổng hợp điều kiện Đóng dự án (0 Task mở, QA đã đạt, tình hình công nợ)
    const projectsRes = await pool.request().query(`
      SELECT
        p.id,
        p.contract_id,
        p.project_name,
        p.status,
        p.lessons_learned,
        CONVERT(VARCHAR(10), p.start_date, 23) AS start_date,
        CASE WHEN p.end_date IS NOT NULL
          THEN CONVERT(VARCHAR(10), p.end_date, 23)
          ELSE NULL
        END AS end_date,
        ct.contract_code,
        ct.total_value,
        ct.payment_stages,
        c.full_name AS client_name,
        (SELECT COUNT(*) FROM dbo.[tasks] t WHERE t.project_id = p.id) AS total_tasks,
        (SELECT COUNT(*) FROM dbo.[tasks] t
          WHERE t.project_id = p.id AND t.status NOT IN (N'Hoàn thành', N'Đã đóng')) AS open_tasks,
        (SELECT COUNT(*) FROM dbo.[tasks] t
          WHERE t.project_id = p.id AND t.status IN (N'Hoàn thành', N'Đã đóng')) AS done_tasks,
        (SELECT COUNT(*) FROM dbo.[deliverables] d
          INNER JOIN dbo.[tasks] t ON d.task_id = t.id
          WHERE t.project_id = p.id AND d.qa_status = N'Chờ duyệt') AS pending_qa_count,
        (SELECT COUNT(*) FROM dbo.[deliverables] d
          INNER JOIN dbo.[tasks] t ON d.task_id = t.id
          WHERE t.project_id = p.id AND d.qa_status IN (N'Đạt', N'Đạt QA')) AS approved_qa_count,
        (SELECT COUNT(*) FROM dbo.[feedbacks] f
          INNER JOIN dbo.[deliverables] d ON f.deliverable_id = d.id
          INNER JOIN dbo.[tasks] t ON d.task_id = t.id
          WHERE t.project_id = p.id AND f.status NOT IN (N'Hoàn tất', N'Đã nghiệm thu')) AS open_feedbacks,
        (SELECT COUNT(*) FROM dbo.[payments] py
          WHERE py.contract_id = p.contract_id AND py.status = N'Đã thanh toán') AS paid_turns,
        (SELECT COUNT(*) FROM dbo.[payments] py
          WHERE py.contract_id = p.contract_id AND py.status <> N'Đã thanh toán') AS unpaid_payments,
        ISNULL((SELECT SUM(py.amount) FROM dbo.[payments] py
          WHERE py.contract_id = p.contract_id AND py.status = N'Đã thanh toán'), 0) AS total_paid_amount
      FROM dbo.[projects] p
      INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
      LEFT JOIN dbo.[users] c ON ct.client_id = c.id
      ORDER BY
        CASE WHEN p.status = N'Đã đóng' THEN 2 ELSE 1 END,
        p.id DESC
    `);

    return res.status(200).json({
      deliverables: deliverablesRes.recordset.map((d) => ({
        ...d,
        security_checked: Boolean(d.security_checked),
      })),
      feedbacks: feedbacksRes.recordset,
      projects: projectsRes.recordset,
    });
  } catch (error) {
    console.error('Lỗi tải dữ liệu Kiểm duyệt QA & Bàn giao:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi tải dữ liệu Kiểm duyệt QA: ${error.message}`,
    });
  }
};

// 2. Manager kiểm duyệt QA nội bộ một bài nộp của Member ('approve' -> Đạt | 'reject' -> Trả lại sửa)
const reviewDeliverableByManager = async (req, res) => {
  try {
    const managerId = getCurrentUserId(req.user);
    const managerName = req.user?.full_name || managerId;
    const deliverableId = Number(req.params.id);

    const decision = (req.body.decision || '').trim(); // 'approve' | 'reject'
    const managerComment = (req.body.manager_comment || '').trim();

    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({ message: 'Quyết định kiểm duyệt QA không hợp lệ.' });
    }
    if (decision === 'reject' && !managerComment) {
      return res.status(400).json({
        message: 'Khi từ chối & trả Task về sửa lại, bắt buộc nhập nhận xét chi tiết cho Member.',
      });
    }

    const pool = await connectDB();
    const checkRes = await pool
      .request()
      .input('id', sql.Int, deliverableId)
      .query(`
        SELECT d.id, d.task_id, d.qa_status, t.task_name, t.status AS task_status, t.change_history
        FROM dbo.[deliverables] d
        INNER JOIN dbo.[tasks] t ON d.task_id = t.id
        WHERE d.id = @id
      `);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy bản nộp kết quả này.' });
    }

    const item = checkRes.recordset[0];
    if (item.qa_status !== 'Chờ duyệt') {
      return res.status(400).json({
        message: `Chỉ có thể kiểm duyệt bản nộp đang ở trạng thái "Chờ duyệt" (hiện tại: "${item.qa_status}").`,
      });
    }

    const nextQaStatus = decision === 'approve' ? 'Đạt' : 'Trả lại sửa';
    const nextTaskStatus = decision === 'approve' ? 'Hoàn thành' : 'Đang làm';
    const finalComment =
      managerComment ||
      (decision === 'approve'
        ? 'Đạt chuẩn QA nội bộ, đủ điều kiện đóng gói bàn giao Client và bàn giao mã nguồn.'
        : '');

    const history = safeParseJsonArray(item.change_history);
    history.unshift({
      changed_at: new Date().toISOString(),
      changed_by: `${managerName} (${managerId})`,
      reason: finalComment,
      changes: [
        decision === 'approve'
          ? `Duyệt QA Đạt cho bản nộp #DLV-${String(deliverableId).padStart(3, '0')} → Task Hoàn thành`
          : `Từ chối QA bản nộp #DLV-${String(deliverableId).padStart(3, '0')} → Trả Task về Đang làm`,
      ],
    });

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      await new sql.Request(tx)
        .input('id', sql.Int, deliverableId)
        .input('qa_status', sql.NVarChar(50), nextQaStatus)
        .input('manager_comment', sql.NVarChar(sql.MAX), finalComment)
        .input('reviewed_by', sql.VarChar(20), managerId)
        .query(`
          UPDATE dbo.[deliverables]
          SET qa_status = @qa_status,
              manager_comment = @manager_comment,
              reviewed_by = @reviewed_by
          WHERE id = @id
        `);

      await new sql.Request(tx)
        .input('task_id', sql.Int, item.task_id)
        .input('status', sql.NVarChar(50), nextTaskStatus)
        .input('change_history', sql.NVarChar(sql.MAX), JSON.stringify(history))
        .query(`
          UPDATE dbo.[tasks]
          SET status = @status,
              blocked_reason = NULL,
              change_history = @change_history
          WHERE id = @task_id
        `);

      await tx.commit();
    } catch (txErr) {
      await tx.rollback();
      throw txErr;
    }

    return res.status(200).json({
      message:
        decision === 'approve'
          ? `Đã duyệt QA Đạt cho "${item.task_name}"! Member có thể bàn giao mã nguồn để đóng Task và sản phẩm đã sẵn sàng cho Client kiểm thử.`
          : `Đã từ chối QA và trả "${item.task_name}" về trạng thái Đang làm kèm nhận xét sửa lại cho Member.`,
    });
  } catch (error) {
    console.error('Lỗi kiểm duyệt QA:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi kiểm duyệt QA: ${error.message}` });
  }
};

// 3. Phân loại & xử lý phản hồi từ Client (mở lại Task sửa miễn phí / chuyển lập phụ lục / hoàn tất)
const handleClientFeedback = async (req, res) => {
  try {
    const managerId = getCurrentUserId(req.user);
    const managerName = req.user?.full_name || managerId;
    const feedbackId = Number(req.params.id);
    const action = (req.body.action || '').trim(); // 'reopen_free' | 'require_subquote' | 'complete'

    if (!['reopen_free', 'require_subquote', 'complete'].includes(action)) {
      return res.status(400).json({ message: 'Hành động xử lý phản hồi không hợp lệ.' });
    }

    const pool = await connectDB();
    const fbRes = await pool
      .request()
      .input('id', sql.Int, feedbackId)
      .query(`
        SELECT f.id, f.content, f.revision_count, f.status, d.task_id, t.task_name, t.change_history,
               ISNULL(ct.max_free_revisions, 3) AS max_free_revisions
        FROM dbo.[feedbacks] f
        INNER JOIN dbo.[deliverables] d ON f.deliverable_id = d.id
        INNER JOIN dbo.[tasks] t ON d.task_id = t.id
        INNER JOIN dbo.[projects] p ON t.project_id = p.id
        INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
        WHERE f.id = @id
      `);

    if (fbRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy phản hồi này.' });
    }

    const fb = fbRes.recordset[0];

    if (action === 'reopen_free') {
      if (Number(fb.revision_count || 0) > Number(fb.max_free_revisions || 3)) {
        return res.status(400).json({
          message: `Phản hồi này đã vượt giới hạn ${fb.max_free_revisions} lần chỉnh sửa miễn phí. Vui lòng chuyển sang lập Báo giá phụ lục bổ sung.`,
        });
      }

      const history = safeParseJsonArray(fb.change_history);
      history.unshift({
        changed_at: new Date().toISOString(),
        changed_by: `${managerName} (${managerId})`,
        reason: `Mở lại Task theo phản hồi Client #FB-${String(feedbackId).padStart(3, '0')}: ${fb.content}`,
        changes: ['Mở lại Task sửa miễn phí trong phạm vi → Đang làm'],
      });

      const tx = new sql.Transaction(pool);
      await tx.begin();
      try {
        await new sql.Request(tx)
          .input('id', sql.Int, feedbackId)
          .query(`UPDATE dbo.[feedbacks] SET status = N'Đang sửa' WHERE id = @id`);

        await new sql.Request(tx)
          .input('task_id', sql.Int, fb.task_id)
          .input('change_history', sql.NVarChar(sql.MAX), JSON.stringify(history))
          .query(`
            UPDATE dbo.[tasks]
            SET status = N'Đang làm', change_history = @change_history
            WHERE id = @task_id
          `);

        await tx.commit();
      } catch (txErr) {
        await tx.rollback();
        throw txErr;
      }

      return res.status(200).json({
        message: `Đã mở lại Task "${fb.task_name}" để Member khắc phục miễn phí theo phản hồi Client!`,
      });
    }

    const nextFbStatus = action === 'require_subquote' ? 'Chờ duyệt phụ lục' : 'Hoàn tất';
    await pool
      .request()
      .input('id', sql.Int, feedbackId)
      .input('status', sql.NVarChar(50), nextFbStatus)
      .query(`UPDATE dbo.[feedbacks] SET status = @status WHERE id = @id`);

    return res.status(200).json({
      message:
        action === 'require_subquote'
          ? 'Đã đánh dấu yêu cầu phát sinh ngoài phạm vi (Chờ duyệt phụ lục). Hãy sang tab Báo giá & Hợp đồng để lập Báo giá phụ lục.'
          : 'Đã đánh dấu phản hồi Client Hoàn tất!',
    });
  } catch (error) {
    console.error('Lỗi xử lý phản hồi Client:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi xử lý phản hồi: ${error.message}` });
  }
};

// 4. Kiểm tra điều kiện & Đóng dự án chính thức (lưu lessons_learned & end_date)
const closeProjectByManager = async (req, res) => {
  try {
    const projectId = Number(req.params.id);
    const lessonsLearned = (req.body.lessons_learned || '').trim();
    const confirmAccepted =
      req.body.confirm_accepted === true || req.body.confirm_accepted === 'true';

    if (!lessonsLearned) {
      return res.status(400).json({
        message: 'Vui lòng ghi nhận tổng kết & bài học kinh nghiệm (lessons_learned) trước khi đóng dự án.',
      });
    }
    if (!confirmAccepted) {
      return res.status(400).json({
        message: 'Vui lòng xác nhận Client đã nghiệm thu 100% và hoàn tất đối soát công nợ.',
      });
    }

    const pool = await connectDB();
    const checkRes = await pool
      .request()
      .input('id', sql.Int, projectId)
      .query(`
        SELECT
          p.id,
          p.contract_id,
          p.project_name,
          p.status,
          (SELECT COUNT(*) FROM dbo.[tasks] t WHERE t.project_id = p.id) AS total_tasks,
          (SELECT COUNT(*) FROM dbo.[tasks] t
            WHERE t.project_id = p.id AND t.status NOT IN (N'Hoàn thành', N'Đã đóng')) AS open_tasks,
          (SELECT COUNT(*) FROM dbo.[deliverables] d
            INNER JOIN dbo.[tasks] t ON d.task_id = t.id
            WHERE t.project_id = p.id AND d.qa_status = N'Chờ duyệt') AS pending_qa,
          (SELECT COUNT(*) FROM dbo.[payments] py
            WHERE py.contract_id = p.contract_id AND py.status <> N'Đã thanh toán') AS unpaid_payments
        FROM dbo.[projects] p
        WHERE p.id = @id
      `);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy dự án này.' });
    }

    const proj = checkRes.recordset[0];
    if (proj.status === 'Đã đóng') {
      return res.status(400).json({ message: 'Dự án này đã được đóng trước đó.' });
    }
    if (Number(proj.total_tasks) === 0) {
      return res.status(400).json({ message: 'Dự án chưa có hạng mục công việc nào hoàn tất để đóng.' });
    }
    if (Number(proj.open_tasks) > 0) {
      return res.status(400).json({
        message: `Không thể đóng dự án vì vẫn còn ${proj.open_tasks} Task đang mở chưa hoàn thành.`,
      });
    }
    if (Number(proj.pending_qa) > 0) {
      return res.status(400).json({
        message: `Không thể đóng dự án vì còn ${proj.pending_qa} sản phẩm đang chờ kiểm duyệt QA.`,
      });
    }
    if (Number(proj.unpaid_payments) > 0) {
      return res.status(400).json({
        message: `Không thể đóng dự án vì còn ${proj.unpaid_payments} đợt thanh toán công nợ chưa hoàn tất đối soát.`,
      });
    }

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      await new sql.Request(tx)
        .input('id', sql.Int, projectId)
        .input('lessons_learned', sql.NVarChar(sql.MAX), lessonsLearned)
        .query(`
          UPDATE dbo.[projects]
          SET status = N'Đã đóng',
              lessons_learned = @lessons_learned,
              end_date = GETDATE()
          WHERE id = @id
        `);

      await new sql.Request(tx)
        .input('contract_id', sql.Int, proj.contract_id)
        .query(`UPDATE dbo.[contracts] SET status = N'Đã đóng' WHERE id = @contract_id`);

      await tx.commit();
    } catch (txErr) {
      await tx.rollback();
      throw txErr;
    }

    return res.status(200).json({
      message: `Đã chính thức đóng dự án "${proj.project_name}", đồng bộ đóng hợp đồng và lưu hồ sơ bài học kinh nghiệm!`,
    });
  } catch (error) {
    console.error('Lỗi đóng dự án:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi đóng dự án: ${error.message}` });
  }
};

module.exports = {
  getManagerQaWorkspace,
  reviewDeliverableByManager,
  handleClientFeedback,
  closeProjectByManager,
};