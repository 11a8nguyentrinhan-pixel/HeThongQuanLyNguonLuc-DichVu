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

// 1. Tải toàn bộ dữ liệu cho tab Dự án & Phân công:
//    - Hợp đồng đã ký chưa khởi tạo dự án
//    - Danh sách Dự án đang quản lý
//    - Danh sách Task thuộc các dự án
//    - Danh sách Member kèm Workload (số Task đang mở) & KPI để phân bổ hợp lý
const getManagerProjectWorkspace = async (req, res) => {
  try {
    const pool = await connectDB();

    // A. Hợp đồng đã ký / đang hiệu lực nhưng chưa tạo Project
    const readyContractsRes = await pool.request().query(`
      SELECT
        ct.id,
        ct.contract_code,
        ct.client_id,
        ct.manager_id,
        ct.total_value,
        ct.payment_stages,
        ISNULL(ct.max_free_revisions, 3) AS max_free_revisions,
        ct.status,
        CASE WHEN ct.signed_date IS NOT NULL
          THEN CONVERT(VARCHAR(19), ct.signed_date, 126) + '+07:00'
          ELSE NULL
        END AS signed_date,
        sr.title AS request_title,
        c.full_name AS client_name,
        m.full_name AS manager_name,
        (SELECT COUNT(*) FROM dbo.[payments] p
          WHERE p.contract_id = ct.id AND p.status = N'Đã thanh toán') AS paid_turns,
        (SELECT TOP 1 p.status FROM dbo.[payments] p
          WHERE p.contract_id = ct.id AND p.payment_turn = 1
          ORDER BY p.id DESC) AS turn1_status,      
        (SELECT TOP 1 p.amount FROM dbo.[payments] p
          WHERE p.contract_id = ct.id AND p.payment_turn = 1
          ORDER BY p.id DESC) AS turn1_amount,      
        CASE WHEN EXISTS (
          SELECT 1 FROM dbo.[payments] p
          WHERE p.contract_id = ct.id
            AND p.payment_turn = 1
            AND p.status = N'Đã thanh toán'
        ) THEN 1 ELSE 0 END AS turn1_paid           
      FROM dbo.[contracts] ct
      INNER JOIN dbo.[quotations] q ON ct.quote_id = q.id
      INNER JOIN dbo.[service_requests] sr ON q.request_id = sr.id
      INNER JOIN dbo.[users] c ON ct.client_id = c.id
      LEFT JOIN dbo.[users] m ON ct.manager_id = m.id
      WHERE ct.status IN (N'Đã ký', N'Đang hiệu lực', N'Active')
        AND NOT EXISTS (SELECT 1 FROM dbo.[projects] p WHERE p.contract_id = ct.id)
      ORDER BY ct.id DESC
    `);

    // B. Danh sách Dự án
    const projectsRes = await pool.request().query(`
      SELECT
        pr.id,
        pr.contract_id,
        pr.manager_id,
        pr.project_name,
        pr.objectives,
        pr.milestones,
        pr.risk_assessment,
        pr.lessons_learned,
        pr.status,
        CONVERT(VARCHAR(10), pr.start_date, 23) AS start_date,
        CASE WHEN pr.end_date IS NOT NULL
          THEN CONVERT(VARCHAR(10), pr.end_date, 23)
          ELSE NULL
        END AS end_date,
        ct.contract_code,
        ct.total_value,
        ct.max_free_revisions,
        c.full_name AS client_name,
        c.id AS client_id,
        m.full_name AS manager_name,
        (SELECT COUNT(*) FROM dbo.[tasks] t WHERE t.project_id = pr.id) AS total_tasks,
        (SELECT COUNT(*) FROM dbo.[tasks] t
          WHERE t.project_id = pr.id AND t.status IN (N'Hoàn thành', N'Đã đóng')) AS done_tasks,
        (SELECT COUNT(*) FROM dbo.[messages] msg
          WHERE msg.project_id = pr.id
            AND msg.sender_id = ct.client_id
            AND ISNULL(msg.is_read, 0) = 0) AS unread_messages
      FROM dbo.[projects] pr
      INNER JOIN dbo.[contracts] ct ON pr.contract_id = ct.id
      INNER JOIN dbo.[users] c ON ct.client_id = c.id
      LEFT JOIN dbo.[users] m ON pr.manager_id = m.id
      ORDER BY pr.id DESC
    `);

    // C. Toàn bộ Task của các dự án
    const tasksRes = await pool.request().query(`
      SELECT
        t.id,
        t.project_id,
        t.member_id,
        t.backup_member_id,
        t.task_name,
        t.description,
        t.criteria,
        t.priority,
        CONVERT(VARCHAR(10), t.due_date, 23) AS due_date,
        t.notify_24h_sent,
        t.blocked_reason,
        t.change_history,
        ISNULL(t.kpi_adjustment, 0) AS kpi_adjustment,
        t.status,
        mb.full_name AS member_name,
        mb.email AS member_email,
        bk.full_name AS backup_member_name
      FROM dbo.[tasks] t
      LEFT JOIN dbo.[users] mb ON t.member_id = mb.id
      LEFT JOIN dbo.[users] bk ON t.backup_member_id = bk.id
      ORDER BY t.project_id DESC, t.due_date ASC, t.id DESC
    `);

    // D. Danh sách Member kèm Workload hiện tại & điểm KPI
    const membersRes = await pool.request().query(`
      SELECT
        u.id,
        u.full_name,
        u.email,
        u.phone,
        ISNULL(u.kpi_score, 0) AS kpi_score,
        u.status,
        (SELECT COUNT(*) FROM dbo.[tasks] t
          WHERE t.member_id = u.id
            AND t.status NOT IN (N'Hoàn thành', N'Đã đóng')) AS active_tasks,
        (SELECT COUNT(*) FROM dbo.[tasks] t
          WHERE t.backup_member_id = u.id
            AND t.status NOT IN (N'Hoàn thành', N'Đã đóng')) AS backup_tasks
      FROM dbo.[users] u
      INNER JOIN dbo.[roles] r ON u.role_id = r.id
      WHERE r.role_name = 'Member'
        AND u.status = N'Active'
      ORDER BY active_tasks ASC, u.full_name ASC
    `);

    const projects = projectsRes.recordset.map((p) => ({
      ...p,
      milestones: safeParseJsonArray(p.milestones),
    }));

    const tasks = tasksRes.recordset.map((t) => ({
      ...t,
      notify_24h_sent: Boolean(t.notify_24h_sent),
      change_history: safeParseJsonArray(t.change_history),
    }));

    return res.status(200).json({
      readyContracts: readyContractsRes.recordset,
      projects,
      tasks,
      members: membersRes.recordset,
    });
  } catch (error) {
    console.error('Lỗi tải dữ liệu Dự án & Phân công:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi tải dữ liệu Dự án & Phân công: ${error.message}`,
    });
  }
};

// 2. Khởi tạo không gian Dự án từ hợp đồng đã ký
const createProjectFromContract = async (req, res) => {
  try {
    const managerId = getCurrentUserId(req.user);
    if (!managerId) {
      return res.status(401).json({ message: 'Không xác định được tài khoản Manager.' });
    }

    const contractId = Number(req.body.contract_id);
    const projectName = (req.body.project_name || '').trim();
    const objectives = (req.body.objectives || '').trim();
    const riskAssessment = (req.body.risk_assessment || '').trim() || null;
    const startDate = (req.body.start_date || '').trim();
    const endDate = (req.body.end_date || '').trim() || null;
    const rawMilestones = Array.isArray(req.body.milestones) ? req.body.milestones : [];

    if (!contractId || !projectName || !objectives || !startDate) {
      return res.status(400).json({
        message: 'Vui lòng nhập đầy đủ Hợp đồng, Tên dự án, Mục tiêu và Ngày bắt đầu.',
      });
    }

    const milestones = rawMilestones
      .map((m) => ({
        name: String(m.name || '').trim(),
        due_date: String(m.due_date || '').trim(),
        deliverable: String(m.deliverable || '').trim(),
        status: m.status || 'Chưa bắt đầu',
      }))
      .filter((m) => m.name);

    if (milestones.length === 0) {
      return res.status(400).json({
        message: 'Vui lòng thiết lập ít nhất 1 cột mốc (Milestone) bàn giao cho dự án.',
      });
    }

    const pool = await connectDB();

    // Kiểm tra hợp đồng hợp lệ và chưa tạo dự án
    const ctCheck = await pool
      .request()
      .input('contract_id', sql.Int, contractId)
      .query(`SELECT id, contract_code, status FROM dbo.[contracts] WHERE id = @contract_id`);

    if (ctCheck.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy hợp đồng này.' });
    }
    if (!['Đã ký', 'Đang hiệu lực'].includes(ctCheck.recordset[0].status)) {
      return res.status(400).json({
        message: 'Chỉ được khởi tạo dự án từ hợp đồng đã ở trạng thái "Đã ký" hoặc "Đang hiệu lực".',
      });
    }

    const dupProj = await pool
      .request()
      .input('contract_id', sql.Int, contractId)
      .query(`SELECT id FROM dbo.[projects] WHERE contract_id = @contract_id`);

    if (dupProj.recordset.length > 0) {
      return res.status(400).json({ message: 'Hợp đồng này đã được khởi tạo dự án rồi.' });
    }

    // BẮT BUỘC: Client phải hoàn tất thanh toán Đợt 1 (Đặt cọc) mới được khởi tạo dự án
      const turn1Res = await pool
        .request()
        .input('contract_id', sql.Int, contractId)
        .query(`
          SELECT TOP 1 status
          FROM dbo.[payments]
          WHERE contract_id = @contract_id AND payment_turn = 1
          ORDER BY id DESC
        `);

      const turn1Status = turn1Res.recordset[0]?.status || 'Chờ thanh toán';
      if (turn1Status !== 'Đã thanh toán') {
        const reasonMap = {
          'Chờ đối soát':
            'Giao dịch đặt cọc Đợt 1 đang chờ Admin đối soát sao kê. Vui lòng đợi Admin xác nhận "Đã thanh toán" trước khi khởi tạo dự án.',
          'Lỗi / Thiếu tiền':
            'Giao dịch đặt cọc Đợt 1 đang bị lỗi hoặc thiếu tiền. Vui lòng phối hợp Client bổ sung chứng từ và đối soát lại.',
        };
        return res.status(400).json({
          message:
            reasonMap[turn1Status] ||
            `Chưa đủ điều kiện khởi tạo! Client cần hoàn tất thanh toán Đợt 1 (Đặt cọc) cho hợp đồng ${ctCheck.recordset[0].contract_code} trước.`,
        });
      }

    const insertRes = await pool
      .request()
      .input('contract_id', sql.Int, contractId)
      .input('manager_id', sql.VarChar(20), managerId)
      .input('project_name', sql.NVarChar(255), projectName)
      .input('objectives', sql.NVarChar(sql.MAX), objectives)
      .input('milestones', sql.NVarChar(sql.MAX), JSON.stringify(milestones))
      .input('risk_assessment', sql.NVarChar(sql.MAX), riskAssessment)
      .input('status', sql.NVarChar(50), 'Đang triển khai')
      .input('start_date', sql.Date, startDate)
      .input('end_date', sql.Date, endDate)
      .query(`
        INSERT INTO dbo.[projects]
          (contract_id, manager_id, project_name, objectives, milestones, risk_assessment, status, start_date, end_date)
        VALUES
          (@contract_id, @manager_id, @project_name, @objectives, @milestones, @risk_assessment, @status, @start_date, @end_date);
        SELECT SCOPE_IDENTITY() AS id;
      `);

    // Đồng bộ chuyển trạng thái hợp đồng sang 'Đang hiệu lực'
    await pool
      .request()
      .input('contract_id', sql.Int, contractId)
      .query(`UPDATE dbo.[contracts] SET status = N'Đang hiệu lực' WHERE id = @contract_id`);

    return res.status(201).json({
      message: `Đã khởi tạo dự án "${projectName}" từ hợp đồng ${ctCheck.recordset[0].contract_code} thành công!`,
      projectId: insertRes.recordset[0]?.id,
    });
  } catch (error) {
    console.error('Lỗi khởi tạo dự án:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi khởi tạo dự án: ${error.message}` });
  }
};

// 3. Cập nhật thông tin Dự án (Mục tiêu, Cột mốc Milestones, Đánh giá rủi ro)
const updateProject = async (req, res) => {
  try {
    const projectId = Number(req.params.id);
    const projectName = (req.body.project_name || '').trim();
    const objectives = (req.body.objectives || '').trim();
    const riskAssessment = (req.body.risk_assessment || '').trim() || null;
    const startDate = (req.body.start_date || '').trim();
    const endDate = (req.body.end_date || '').trim() || null;
    const rawMilestones = Array.isArray(req.body.milestones) ? req.body.milestones : [];

    if (!projectName || !objectives || !startDate) {
      return res.status(400).json({ message: 'Tên dự án, mục tiêu và ngày bắt đầu không được để trống.' });
    }

    const milestones = rawMilestones
      .map((m) => ({
        name: String(m.name || '').trim(),
        due_date: String(m.due_date || '').trim(),
        deliverable: String(m.deliverable || '').trim(),
        status: m.status || 'Chưa bắt đầu',
      }))
      .filter((m) => m.name);

    const pool = await connectDB();
    const checkRes = await pool
      .request()
      .input('id', sql.Int, projectId)
      .query(`SELECT id, status FROM dbo.[projects] WHERE id = @id`);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy dự án này.' });
    }
    if (checkRes.recordset[0].status === 'Đã đóng') {
      return res.status(400).json({ message: 'Dự án đã đóng, không thể chỉnh sửa.' });
    }

    await pool
      .request()
      .input('id', sql.Int, projectId)
      .input('project_name', sql.NVarChar(255), projectName)
      .input('objectives', sql.NVarChar(sql.MAX), objectives)
      .input('milestones', sql.NVarChar(sql.MAX), JSON.stringify(milestones))
      .input('risk_assessment', sql.NVarChar(sql.MAX), riskAssessment)
      .input('start_date', sql.Date, startDate)
      .input('end_date', sql.Date, endDate)
      .query(`
        UPDATE dbo.[projects]
        SET project_name = @project_name,
            objectives = @objectives,
            milestones = @milestones,
            risk_assessment = @risk_assessment,
            start_date = @start_date,
            end_date = @end_date
        WHERE id = @id
      `);

    return res.status(200).json({ message: 'Đã cập nhật thông tin & cột mốc dự án thành công!' });
  } catch (error) {
    console.error('Lỗi cập nhật dự án:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi cập nhật dự án: ${error.message}` });
  }
};

// 4. Phân rã & Giao Task mới cho Member (tự động bật cờ notify_24h_sent = 1)
const createTask = async (req, res) => {
  try {
    const projectId = Number(req.body.project_id);
    const memberId = (req.body.member_id || '').trim();
    const backupMemberId = (req.body.backup_member_id || '').trim() || null;
    const taskName = (req.body.task_name || '').trim();
    const description = (req.body.description || '').trim();
    const criteria = (req.body.criteria || '').trim();
    const priority = (req.body.priority || 'Trung bình').trim();
    const dueDate = (req.body.due_date || '').trim();

    if (!projectId || !memberId || !taskName || !description || !criteria || !dueDate) {
      return res.status(400).json({
        message: 'Vui lòng nhập đầy đủ Tên Task, Mô tả, Tiêu chí hoàn thành, Người thực hiện và Hạn chót.',
      });
    }
    if (backupMemberId && backupMemberId === memberId) {
      return res.status(400).json({
        message: 'Nhân sự dự phòng (Backup) phải khác với nhân sự thực hiện chính.',
      });
    }

    const pool = await connectDB();

    const projCheck = await pool
      .request()
      .input('project_id', sql.Int, projectId)
      .query(`SELECT id, status FROM dbo.[projects] WHERE id = @project_id`);

    if (projCheck.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy dự án cần giao Task.' });
    }
    if (projCheck.recordset[0].status === 'Đã đóng') {
      return res.status(400).json({ message: 'Dự án đã đóng, không thể tạo thêm Task mới.' });
    }

    const insertRes = await pool
      .request()
      .input('project_id', sql.Int, projectId)
      .input('member_id', sql.VarChar(20), memberId)
      .input('backup_member_id', sql.VarChar(20), backupMemberId)
      .input('task_name', sql.NVarChar(255), taskName)
      .input('description', sql.NVarChar(sql.MAX), description)
      .input('criteria', sql.NVarChar(sql.MAX), criteria)
      .input('priority', sql.NVarChar(50), priority)
      .input('due_date', sql.Date, dueDate)
      .input('notify_24h_sent', sql.Bit, 1)
      .input('change_history', sql.NVarChar(sql.MAX), JSON.stringify([]))
      .input('kpi_adjustment', sql.Float, 0)
      .input('status', sql.NVarChar(50), 'Mới tạo')
      .query(`
        INSERT INTO dbo.[tasks]
          (project_id, member_id, backup_member_id, task_name, description, criteria, priority, due_date, notify_24h_sent, change_history, kpi_adjustment, status)
        VALUES
          (@project_id, @member_id, @backup_member_id, @task_name, @description, @criteria, @priority, @due_date, @notify_24h_sent, @change_history, @kpi_adjustment, @status);
        SELECT SCOPE_IDENTITY() AS id;
      `);

    return res.status(201).json({
      message: `Đã phân công Task "${taskName}" cho nhân sự (${memberId}) và kích hoạt thông báo tự động trước 24h!`,
      taskId: insertRes.recordset[0]?.id,
    });
  } catch (error) {
    console.error('Lỗi tạo Task:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi tạo Task: ${error.message}` });
  }
};

// 5. Điều chỉnh Task (Đổi người làm, hạn chót, ưu tiên hoặc nội dung -> BẮT BUỘC ghi lý do vào change_history)
const updateTaskWithHistory = async (req, res) => {
  try {
    const managerId = getCurrentUserId(req.user);
    const managerName = req.user?.full_name || managerId;
    const taskId = Number(req.params.id);

    const memberId = (req.body.member_id || '').trim();
    const backupMemberId = (req.body.backup_member_id || '').trim() || null;
    const taskName = (req.body.task_name || '').trim();
    const description = (req.body.description || '').trim();
    const criteria = (req.body.criteria || '').trim();
    const priority = (req.body.priority || 'Trung bình').trim();
    const dueDate = (req.body.due_date || '').trim();
    const changeReason = (req.body.change_reason || '').trim();

    if (!changeReason) {
      return res.status(400).json({
        message: 'Theo quy định kiểm toán, bắt buộc nhập rõ LÝ DO thay đổi khi cập nhật Task.',
      });
    }
    if (!memberId || !taskName || !description || !criteria || !dueDate) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ thông tin bắt buộc của Task.' });
    }
    if (backupMemberId && backupMemberId === memberId) {
      return res.status(400).json({
        message: 'Nhân sự dự phòng (Backup) phải khác với nhân sự thực hiện chính.',
      });
    }

    const pool = await connectDB();
    const existingRes = await pool
      .request()
      .input('id', sql.Int, taskId)
      .query(`
        SELECT
          id, member_id, backup_member_id, task_name, description, criteria, priority,
          CONVERT(VARCHAR(10), due_date, 23) AS due_date,
          change_history, status
        FROM dbo.[tasks]
        WHERE id = @id
      `);

    if (existingRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy Task cần cập nhật.' });
    }

    const oldTask = existingRes.recordset[0];
    const diffs = [];
    if (oldTask.member_id !== memberId) {
      diffs.push(`Đổi người thực hiện: ${oldTask.member_id} → ${memberId}`);
    }
    if ((oldTask.backup_member_id || null) !== backupMemberId) {
      diffs.push(
        `Đổi nhân sự Backup: ${oldTask.backup_member_id || 'Không có'} → ${backupMemberId || 'Không có'}`
      );
    }
    if (oldTask.due_date !== dueDate) {
      diffs.push(`Đổi hạn chót: ${oldTask.due_date} → ${dueDate}`);
    }
    if (oldTask.priority !== priority) {
      diffs.push(`Đổi ưu tiên: ${oldTask.priority} → ${priority}`);
    }
    if (oldTask.task_name !== taskName || oldTask.description !== description || oldTask.criteria !== criteria) {
      diffs.push('Cập nhật tên / mô tả / tiêu chí hoàn thành');
    }

    const history = safeParseJsonArray(oldTask.change_history);
    history.unshift({
      changed_at: new Date().toISOString(),
      changed_by: `${managerName} (${managerId})`,
      reason: changeReason,
      changes: diffs.length > 0 ? diffs : ['Cập nhật chi tiết cấu hình Task'],
    });

    await pool
      .request()
      .input('id', sql.Int, taskId)
      .input('member_id', sql.VarChar(20), memberId)
      .input('backup_member_id', sql.VarChar(20), backupMemberId)
      .input('task_name', sql.NVarChar(255), taskName)
      .input('description', sql.NVarChar(sql.MAX), description)
      .input('criteria', sql.NVarChar(sql.MAX), criteria)
      .input('priority', sql.NVarChar(50), priority)
      .input('due_date', sql.Date, dueDate)
      .input('change_history', sql.NVarChar(sql.MAX), JSON.stringify(history))
      .query(`
        UPDATE dbo.[tasks]
        SET member_id = @member_id,
            backup_member_id = @backup_member_id,
            task_name = @task_name,
            description = @description,
            criteria = @criteria,
            priority = @priority,
            due_date = @due_date,
            change_history = @change_history
        WHERE id = @id
      `);

    return res.status(200).json({
      message: 'Đã cập nhật Task và lưu vết lý do thay đổi vào lịch sử kiểm toán!',
    });
  } catch (error) {
    console.error('Lỗi cập nhật Task:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi cập nhật Task: ${error.message}` });
  }
};

module.exports = {
  getManagerProjectWorkspace,
  createProjectFromContract,
  updateProject,
  createTask,
  updateTaskWithHistory,
};