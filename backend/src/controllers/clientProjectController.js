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

// 1. Lấy danh sách Dự án của Client đang đăng nhập
//    (Chỉ trả tiến độ tổng thể & Milestones — ẩn toàn bộ Task chi tiết / Member nội bộ)
const getClientProjects = async (req, res) => {
  try {
    const clientId = getCurrentUserId(req.user);
    if (!clientId) {
      return res.status(401).json({ message: 'Không xác định được tài khoản Khách hàng.' });
    }

    const pool = await connectDB();

    const projectsRes = await pool
      .request()
      .input('client_id', sql.VarChar(20), clientId)
      .query(`
        SELECT
          p.id,
          p.contract_id,
          p.manager_id,
          p.project_name,
          p.objectives,
          p.milestones,
          p.lessons_learned,
          p.status,
          CONVERT(VARCHAR(10), p.start_date, 23) AS start_date,
          CASE WHEN p.end_date IS NOT NULL
            THEN CONVERT(VARCHAR(10), p.end_date, 23)
            ELSE NULL
          END AS end_date,
          ct.contract_code,
          ct.total_value,
          ct.payment_stages,
          ISNULL(ct.max_free_revisions, 3) AS max_free_revisions,
          ct.status AS contract_status,
          mg.full_name AS manager_name,
          mg.email AS manager_email,
          mg.phone AS manager_phone,
          (SELECT COUNT(*) FROM dbo.[tasks] t WHERE t.project_id = p.id) AS total_tasks,
          (SELECT COUNT(*) FROM dbo.[tasks] t
            WHERE t.project_id = p.id AND t.status IN (N'Hoàn thành', N'Đã đóng')) AS done_tasks,
          (SELECT COUNT(*) FROM dbo.[deliverables] d
            INNER JOIN dbo.[tasks] t ON d.task_id = t.id
            WHERE t.project_id = p.id AND d.qa_status IN (N'Đạt', N'Đạt QA')) AS ready_deliverables,
          (SELECT COUNT(*) FROM dbo.[payments] py
            WHERE py.contract_id = p.contract_id AND py.status = N'Đã thanh toán') AS paid_turns,
          (SELECT COUNT(*) FROM dbo.[messages] m
            WHERE m.project_id = p.id AND m.receiver_id = @client_id AND ISNULL(m.is_read, 0) = 0) AS unread_messages
        FROM dbo.[projects] p
        INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
        LEFT JOIN dbo.[users] mg ON p.manager_id = mg.id
        WHERE ct.client_id = @client_id
        ORDER BY
          CASE WHEN p.status = N'Đã đóng' THEN 2 ELSE 1 END,
          p.id DESC
      `);

    const projects = projectsRes.recordset.map((p) => {
      const total = Number(p.total_tasks || 0);
      const done = Number(p.done_tasks || 0);
      const progressPercent =
        p.status === 'Đã đóng' ? 100 : total > 0 ? Math.round((done / total) * 100) : 0;

      // Không trả ra danh sách Task nội bộ; chỉ giữ tỷ lệ phần trăm tổng thể
      return {
        id: p.id,
        contract_id: p.contract_id,
        contract_code: p.contract_code,
        contract_status: p.contract_status,
        total_value: p.total_value,
        payment_stages: p.payment_stages,
        max_free_revisions: p.max_free_revisions,
        paid_turns: Number(p.paid_turns || 0),
        manager_id: p.manager_id,
        manager_name: p.manager_name,
        manager_email: p.manager_email,
        manager_phone: p.manager_phone,
        project_name: p.project_name,
        objectives: p.objectives,
        milestones: safeParseJsonArray(p.milestones),
        lessons_learned: p.lessons_learned,
        status: p.status,
        start_date: p.start_date,
        end_date: p.end_date,
        progress_percent: progressPercent,
        ready_deliverables: Number(p.ready_deliverables || 0),
        unread_messages: Number(p.unread_messages || 0),
      };
    });

    return res.status(200).json({ projects });
  } catch (error) {
    console.error('Lỗi tải danh sách dự án của Client:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi tải danh sách dự án: ${error.message}`,
    });
  }
};

// 2. Lấy lịch sử tin nhắn trao đổi tiến độ giữa Client và Manager theo dự án
const getProjectMessages = async (req, res) => {
  try {
    const currentUserId = getCurrentUserId(req.user);
    const currentRole = req.user?.role;
    const projectId = Number(req.params.id);

    if (!projectId) {
      return res.status(400).json({ message: 'Mã dự án không hợp lệ.' });
    }

    const pool = await connectDB();

    // Kiểm tra quyền xem dự án (Client phải là chủ hợp đồng; Manager có quyền điều phối)
    const projRes = await pool
      .request()
      .input('id', sql.Int, projectId)
      .query(`
        SELECT p.id, p.manager_id, ct.client_id
        FROM dbo.[projects] p
        INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
        WHERE p.id = @id
      `);

    if (projRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy dự án này.' });
    }

    const proj = projRes.recordset[0];
    if (currentRole === 'Client' && proj.client_id !== currentUserId) {
      return res.status(403).json({ message: 'Bạn không có quyền xem tin nhắn của dự án này.' });
    }

    // Đánh dấu đã đọc các tin nhắn gửi tới người đang xem
    await pool
      .request()
      .input('project_id', sql.Int, projectId)
      .input('receiver_id', sql.VarChar(20), currentUserId)
      .query(`
        UPDATE dbo.[messages]
        SET is_read = 1
        WHERE project_id = @project_id AND receiver_id = @receiver_id AND ISNULL(is_read, 0) = 0
      `);

    const msgRes = await pool
      .request()
      .input('project_id', sql.Int, projectId)
      .query(`
        SELECT
          m.sender_id,
          m.receiver_id,
          m.content,
          ISNULL(m.is_read, 0) AS is_read,
          CONVERT(VARCHAR(19), m.created_at, 126) + '+07:00' AS created_at,
          s.full_name AS sender_name,
          r.role_name AS sender_role
        FROM dbo.[messages] m
        LEFT JOIN dbo.[users] s ON m.sender_id = s.id
        LEFT JOIN dbo.[roles] r ON s.role_id = r.id
        WHERE m.project_id = @project_id
        ORDER BY m.created_at ASC
      `);

    return res.status(200).json({
      messages: msgRes.recordset.map((item, idx) => ({
        key: `${item.sender_id}-${item.created_at}-${idx}`,
        ...item,
        is_mine: item.sender_id === currentUserId,
      })),
    });
  } catch (error) {
    console.error('Lỗi tải tin nhắn dự án:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi tải lịch sử trao đổi: ${error.message}`,
    });
  }
};

// 3. Gửi tin nhắn trao đổi tiến độ (Client -> Manager hoặc Manager -> Client)
const sendProjectMessage = async (req, res) => {
  try {
    const currentUserId = getCurrentUserId(req.user);
    const currentRole = req.user?.role;
    const projectId = Number(req.params.id);
    const content = (req.body.content || '').trim();

    if (!projectId || !content) {
      return res.status(400).json({ message: 'Vui lòng nhập nội dung tin nhắn cần trao đổi.' });
    }

    const pool = await connectDB();
    const projRes = await pool
      .request()
      .input('id', sql.Int, projectId)
      .query(`
        SELECT p.id, p.manager_id, p.status, ct.client_id
        FROM dbo.[projects] p
        INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
        WHERE p.id = @id
      `);

    if (projRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy dự án này.' });
    }

    const proj = projRes.recordset[0];
    if (currentRole === 'Client' && proj.client_id !== currentUserId) {
      return res.status(403).json({ message: 'Bạn không có quyền nhắn tin trong dự án này.' });
    }
    if (proj.status === 'Đã đóng') {
      return res.status(400).json({
        message: 'Dự án đã đóng hoàn tất. Nếu cần bảo trì hoặc hỗ trợ mới, vui lòng tạo Yêu cầu dịch vụ mới.',
      });
    }

    const receiverId = currentRole === 'Client' ? proj.manager_id : proj.client_id;
    if (!receiverId) {
      return res.status(400).json({ message: 'Không xác định được người nhận tin nhắn.' });
    }

    await pool
      .request()
      .input('project_id', sql.Int, projectId)
      .input('sender_id', sql.VarChar(20), currentUserId)
      .input('receiver_id', sql.VarChar(20), receiverId)
      .input('content', sql.NVarChar(sql.MAX), content)
      .query(`
        INSERT INTO dbo.[messages] (project_id, sender_id, receiver_id, content, is_read, created_at)
        VALUES (@project_id, @sender_id, @receiver_id, @content, 0, GETDATE())
      `);

    return res.status(201).json({ message: currentRole === 'Client'? 'Đã gửi tin nhắn trao đổi tới Manager!': 'Đã gửi phản hồi tiến độ tới Khách hàng!', });
  } catch (error) {
    console.error('Lỗi gửi tin nhắn dự án:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi gửi tin nhắn: ${error.message}`,
    });
  }
};

module.exports = {
  getClientProjects,
  getProjectMessages,
  sendProjectMessage,
};