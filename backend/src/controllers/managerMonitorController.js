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

// 1. Tải toàn bộ dữ liệu Giám sát Kanban, Timesheet, KPI & Rủi ro tuần
const getManagerMonitorData = async (req, res) => {
  try {
    const pool = await connectDB();

    // A. Danh sách Dự án (để lọc Kanban & cập nhật đánh giá rủi ro tuần)
    const projectsRes = await pool.request().query(`
      SELECT
        p.id,
        p.project_name,
        p.risk_assessment,
        p.status,
        CONVERT(VARCHAR(10), p.start_date, 23) AS start_date,
        CASE WHEN p.end_date IS NOT NULL
          THEN CONVERT(VARCHAR(10), p.end_date, 23)
          ELSE NULL
        END AS end_date,
        ct.contract_code,
        c.full_name AS client_name
      FROM dbo.[projects] p
      INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
      INNER JOIN dbo.[users] c ON ct.client_id = c.id
      ORDER BY p.id DESC
    `);

    // B. Toàn bộ Task phục vụ bảng Kanban 5 cột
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
        p.project_name,
        ct.contract_code,
        mb.full_name AS member_name,
        mb.email AS member_email,
        ISNULL(mb.kpi_score, 0) AS member_kpi_score,
        bk.full_name AS backup_member_name,
        ISNULL((SELECT SUM(ts.duration_hours) FROM dbo.[timesheets] ts WHERE ts.task_id = t.id), 0) AS total_hours,
        (SELECT COUNT(*) FROM dbo.[timesheets] ts WHERE ts.task_id = t.id AND ts.end_time IS NULL) AS active_timer_count
      FROM dbo.[tasks] t
      INNER JOIN dbo.[projects] p ON t.project_id = p.id
      INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
      LEFT JOIN dbo.[users] mb ON t.member_id = mb.id
      LEFT JOIN dbo.[users] bk ON t.backup_member_id = bk.id
      ORDER BY
        CASE t.status
          WHEN N'Bị chặn' THEN 1
          WHEN N'Đang làm' THEN 2
          WHEN N'Chờ duyệt' THEN 3
          WHEN N'Mới tạo' THEN 4
          ELSE 5
        END,
        t.due_date ASC,
        t.id DESC
    `);

    // C. Bảng tổng hợp hiệu suất KPI & Công suất giờ làm của từng Member
    const membersRes = await pool.request().query(`
      SELECT
        u.id,
        u.full_name,
        u.email,
        ISNULL(u.kpi_score, 0) AS kpi_score,
        (SELECT COUNT(*) FROM dbo.[tasks] t WHERE t.member_id = u.id) AS total_tasks,
        (SELECT COUNT(*) FROM dbo.[tasks] t
          WHERE t.member_id = u.id AND t.status NOT IN (N'Hoàn thành', N'Đã đóng')) AS open_tasks,
        (SELECT COUNT(*) FROM dbo.[tasks] t
          WHERE t.member_id = u.id AND t.status = N'Bị chặn') AS blocked_tasks,
        (SELECT COUNT(*) FROM dbo.[tasks] t
          WHERE t.member_id = u.id AND t.status IN (N'Hoàn thành', N'Đã đóng')) AS done_tasks,
        (SELECT COUNT(*) FROM dbo.[tasks] t
          WHERE t.backup_member_id = u.id AND t.status NOT IN (N'Hoàn thành', N'Đã đóng')) AS backup_tasks,
        ISNULL((SELECT SUM(ts.duration_hours) FROM dbo.[timesheets] ts WHERE ts.member_id = u.id), 0) AS total_hours
      FROM dbo.[users] u
      INNER JOIN dbo.[roles] r ON u.role_id = r.id
      WHERE r.role_name = 'Member'
        AND u.status = N'Active'
      ORDER BY u.kpi_score DESC, u.full_name ASC
    `);

    // D. Nhật ký Timesheet toàn đội (Daily Tracking)
    const timesheetsRes = await pool.request().query(`
      SELECT TOP 100
        ts.id,
        ts.task_id,
        ts.member_id,
        CONVERT(VARCHAR(19), ts.start_time, 126) + '+07:00' AS start_time,
        CASE WHEN ts.end_time IS NOT NULL
          THEN CONVERT(VARCHAR(19), ts.end_time, 126) + '+07:00'
          ELSE NULL
        END AS end_time,
        ISNULL(ts.duration_hours, 0) AS duration_hours,
        ts.work_note,
        t.task_name,
        t.status AS task_status,
        p.id AS project_id,
        p.project_name,
        u.full_name AS member_name
      FROM dbo.[timesheets] ts
      INNER JOIN dbo.[tasks] t ON ts.task_id = t.id
      INNER JOIN dbo.[projects] p ON t.project_id = p.id
      INNER JOIN dbo.[users] u ON ts.member_id = u.id
      ORDER BY ts.id DESC
    `);

    const tasks = tasksRes.recordset.map((t) => ({
      ...t,
      notify_24h_sent: Boolean(t.notify_24h_sent),
      has_active_timer: Number(t.active_timer_count || 0) > 0,
      change_history: safeParseJsonArray(t.change_history),
    }));

    return res.status(200).json({
      projects: projectsRes.recordset,
      tasks,
      members: membersRes.recordset,
      timesheets: timesheetsRes.recordset,
    });
  } catch (error) {
    console.error('Lỗi tải dữ liệu Giám sát Kanban & KPI:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi tải dữ liệu Giám sát: ${error.message}`,
    });
  }
};

// 2. Tháo gỡ điểm nghẽn (Mở khóa Task 'Bị chặn' -> 'Đang làm') và/hoặc Điều động nhân sự Backup
const resolveBlockedOrAssignBackup = async (req, res) => {
  try {
    const managerId = getCurrentUserId(req.user);
    const managerName = req.user?.full_name || managerId;
    const taskId = Number(req.params.id);

    const backupMemberId = (req.body.backup_member_id || '').trim() || null;
    const unlockToInProgress =
      req.body.unlock_to_in_progress === true || req.body.unlock_to_in_progress === 'true';
    const resolutionNote = (req.body.resolution_note || '').trim();

    if (!resolutionNote) {
      return res.status(400).json({
        message: 'Vui lòng nhập phương án tháo gỡ hoặc ghi chú điều động hỗ trợ cho Member.',
      });
    }

    const pool = await connectDB();
    const taskRes = await pool
      .request()
      .input('id', sql.Int, taskId)
      .query(`
        SELECT id, task_name, member_id, backup_member_id, status, blocked_reason, change_history
        FROM dbo.[tasks]
        WHERE id = @id
      `);

    if (taskRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy Task cần xử lý.' });
    }

    const task = taskRes.recordset[0];
    if (['Hoàn thành', 'Đã đóng'].includes(task.status)) {
      return res.status(400).json({ message: 'Task đã hoàn tất/đóng, không thể điều phối thêm.' });
    }
    if (backupMemberId && backupMemberId === task.member_id) {
      return res.status(400).json({
        message: 'Nhân sự dự phòng (Backup) phải khác với người thực hiện chính.',
      });
    }

    const nextStatus = unlockToInProgress ? 'Đang làm' : task.status;
    const nextBlockedReason = unlockToInProgress ? null : task.blocked_reason;

    const changes = [];
    if (unlockToInProgress && task.status === 'Bị chặn') {
      changes.push('Tháo gỡ điểm nghẽn: Bị chặn → Đang làm');
    }
    if ((task.backup_member_id || null) !== backupMemberId) {
      changes.push(
        `Điều động nhân sự Backup: ${task.backup_member_id || 'Chưa có'} → ${backupMemberId || 'Gỡ Backup'}`
      );
    }
    if (changes.length === 0) {
      changes.push('Gửi cảnh báo & hướng dẫn tháo gỡ tiến độ');
    }

    const history = safeParseJsonArray(task.change_history);
    history.unshift({
      changed_at: new Date().toISOString(),
      changed_by: `${managerName} (${managerId})`,
      reason: resolutionNote,
      changes,
    });

    await pool
      .request()
      .input('id', sql.Int, taskId)
      .input('backup_member_id', sql.VarChar(20), backupMemberId)
      .input('status', sql.NVarChar(50), nextStatus)
      .input('blocked_reason', sql.NVarChar(sql.MAX), nextBlockedReason)
      .input('change_history', sql.NVarChar(sql.MAX), JSON.stringify(history))
      .query(`
        UPDATE dbo.[tasks]
        SET backup_member_id = @backup_member_id,
            status = @status,
            blocked_reason = @blocked_reason,
            change_history = @change_history
        WHERE id = @id
      `);

    return res.status(200).json({
      message: unlockToInProgress
        ? `Đã tháo gỡ nghẽn và mở khóa Task "${task.task_name}" về trạng thái Đang làm!`
        : `Đã cập nhật điều động nhân sự Backup / cảnh báo cho Task "${task.task_name}"!`,
    });
  } catch (error) {
    console.error('Lỗi tháo gỡ nghẽn / điều động Backup:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi xử lý điểm nghẽn: ${error.message}`,
    });
  }
};

// 3. Thưởng / Trừ điểm KPI trên Task & đồng bộ users.kpi_score (tính chênh lệch delta an toàn)
const adjustTaskKpi = async (req, res) => {
  try {
    const managerId = getCurrentUserId(req.user);
    const managerName = req.user?.full_name || managerId;
    const taskId = Number(req.params.id);

    const kpiAdjustment = Number(req.body.kpi_adjustment);
    const reason = (req.body.reason || '').trim();

    if (Number.isNaN(kpiAdjustment) || kpiAdjustment < -50 || kpiAdjustment > 50) {
      return res.status(400).json({
        message: 'Điểm thưởng/trừ KPI phải nằm trong khoảng từ -50 đến +50.',
      });
    }
    if (!reason) {
      return res.status(400).json({
        message: 'Vui lòng nhập lý do thưởng KPI (hoàn thành sớm) hoặc trừ KPI (trễ hạn chủ quan).',
      });
    }

    const pool = await connectDB();
    const taskRes = await pool
      .request()
      .input('id', sql.Int, taskId)
      .query(`
        SELECT id, task_name, member_id, ISNULL(kpi_adjustment, 0) AS kpi_adjustment, change_history
        FROM dbo.[tasks]
        WHERE id = @id
      `);

    if (taskRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy Task cần chấm KPI.' });
    }

    const task = taskRes.recordset[0];
    const oldAdjustment = Number(task.kpi_adjustment || 0);
    const delta = Number((kpiAdjustment - oldAdjustment).toFixed(2));

    const history = safeParseJsonArray(task.change_history);
    history.unshift({
      changed_at: new Date().toISOString(),
      changed_by: `${managerName} (${managerId})`,
      reason,
      changes: [
        `Đánh giá KPI Task: ${oldAdjustment > 0 ? `+${oldAdjustment}` : oldAdjustment} → ${
          kpiAdjustment > 0 ? `+${kpiAdjustment}` : kpiAdjustment
        } điểm (Chênh lệch vào tổng KPI: ${delta >= 0 ? `+${delta}` : delta})`,
      ],
    });

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      await new sql.Request(tx)
        .input('id', sql.Int, taskId)
        .input('kpi_adjustment', sql.Float, kpiAdjustment)
        .input('change_history', sql.NVarChar(sql.MAX), JSON.stringify(history))
        .query(`
          UPDATE dbo.[tasks]
          SET kpi_adjustment = @kpi_adjustment,
              change_history = @change_history
          WHERE id = @id
        `);

      await new sql.Request(tx)
        .input('member_id', sql.VarChar(20), task.member_id)
        .input('delta', sql.Float, delta)
        .query(`
          UPDATE dbo.[users]
          SET kpi_score = ROUND(ISNULL(kpi_score, 0) + @delta, 2)
          WHERE id = @member_id
        `);

      await tx.commit();
    } catch (txErr) {
      await tx.rollback();
      throw txErr;
    }

    return res.status(200).json({
      message: `Đã ghi nhận điều chỉnh KPI (${kpiAdjustment > 0 ? `+${kpiAdjustment}` : kpiAdjustment} điểm) cho nhân sự ${task.member_id}!`,
    });
  } catch (error) {
    console.error('Lỗi cập nhật KPI Task:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi đánh giá KPI: ${error.message}` });
  }
};

// 4. Cập nhật nhanh Đánh giá rủi ro Tuần (Weekly Review) cho Dự án
const updateWeeklyRiskAssessment = async (req, res) => {
  try {
    const projectId = Number(req.params.id);
    const riskAssessment = (req.body.risk_assessment || '').trim();

    if (!riskAssessment) {
      return res.status(400).json({ message: 'Vui lòng nhập nội dung đánh giá rủi ro tuần.' });
    }

    const pool = await connectDB();
    const checkRes = await pool
      .request()
      .input('id', sql.Int, projectId)
      .query(`SELECT id, project_name FROM dbo.[projects] WHERE id = @id`);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy dự án cần cập nhật rủi ro.' });
    }

    await pool
      .request()
      .input('id', sql.Int, projectId)
      .input('risk_assessment', sql.NVarChar(sql.MAX), riskAssessment)
      .query(`UPDATE dbo.[projects] SET risk_assessment = @risk_assessment WHERE id = @id`);

    return res.status(200).json({
      message: `Đã lưu báo cáo đánh giá rủi ro tuần cho "${checkRes.recordset[0].project_name}"!`,
    });
  } catch (error) {
    console.error('Lỗi cập nhật rủi ro tuần:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi lưu đánh giá rủi ro: ${error.message}` });
  }
};

module.exports = {
  getManagerMonitorData,
  resolveBlockedOrAssignBackup,
  adjustTaskKpi,
  updateWeeklyRiskAssessment,
};