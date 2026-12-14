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

// 1. Lấy toàn bộ không gian làm việc của Member (Task được giao, Timesheet, Deliverables, KPI)
const getMemberWorkspace = async (req, res) => {
  try {
    const memberId = getCurrentUserId(req.user);
    if (!memberId) {
      return res.status(401).json({ message: 'Không xác định được tài khoản Member.' });
    }

    const pool = await connectDB();

    // A. Điểm KPI cá nhân
    const profileRes = await pool
      .request()
      .input('id', sql.VarChar(20), memberId)
      .query(`SELECT id, full_name, ISNULL(kpi_score, 0) AS kpi_score FROM dbo.[users] WHERE id = @id`);

    // B. Danh sách Task được giao chính hoặc được điều động Backup
    const tasksRes = await pool
      .request()
      .input('member_id', sql.VarChar(20), memberId)
      .query(`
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
          p.status AS project_status,
          ct.contract_code,
          mg.full_name AS manager_name,
          mg.email AS manager_email,
          pm.full_name AS primary_member_name,
          bk.full_name AS backup_member_name,
          ISNULL((SELECT SUM(ts.duration_hours) FROM dbo.[timesheets] ts WHERE ts.task_id = t.id), 0) AS total_hours,
          (SELECT TOP 1 d.qa_status FROM dbo.[deliverables] d WHERE d.task_id = t.id ORDER BY d.id DESC) AS latest_qa_status,
          (SELECT TOP 1 d.manager_comment FROM dbo.[deliverables] d WHERE d.task_id = t.id ORDER BY d.id DESC) AS latest_manager_comment
        FROM dbo.[tasks] t
        INNER JOIN dbo.[projects] p ON t.project_id = p.id
        INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
        LEFT JOIN dbo.[users] mg ON p.manager_id = mg.id
        LEFT JOIN dbo.[users] pm ON t.member_id = pm.id
        LEFT JOIN dbo.[users] bk ON t.backup_member_id = bk.id
        WHERE (t.member_id = @member_id OR t.backup_member_id = @member_id)
        ORDER BY
          CASE t.status
            WHEN N'Đang làm' THEN 1
            WHEN N'Bị chặn' THEN 2
            WHEN N'Mới tạo' THEN 3
            WHEN N'Chờ duyệt' THEN 4
            ELSE 5
          END,
          t.due_date ASC,
          t.id DESC
      `);

    // C. Lịch sử Timesheet của Member
    const timesheetsRes = await pool
      .request()
      .input('member_id', sql.VarChar(20), memberId)
      .query(`
        SELECT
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
          p.project_name
        FROM dbo.[timesheets] ts
        INNER JOIN dbo.[tasks] t ON ts.task_id = t.id
        INNER JOIN dbo.[projects] p ON t.project_id = p.id
        WHERE ts.member_id = @member_id
        ORDER BY ts.id DESC
      `);

    // D. Danh sách bài nộp & phản hồi QA của các Task thuộc Member
    const deliverablesRes = await pool
      .request()
      .input('member_id', sql.VarChar(20), memberId)
      .query(`
        SELECT
          d.id,
          d.task_id,
          d.file_url,
          d.security_checked,
          d.qa_status,
          d.manager_comment,
          d.source_code_url,
          CONVERT(VARCHAR(19), d.submitted_at, 126) + '+07:00' AS submitted_at,
          t.task_name,
          t.status AS task_status,
          p.project_name,
          rv.full_name AS reviewer_name
        FROM dbo.[deliverables] d
        INNER JOIN dbo.[tasks] t ON d.task_id = t.id
        INNER JOIN dbo.[projects] p ON t.project_id = p.id
        LEFT JOIN dbo.[users] rv ON d.reviewed_by = rv.id
        WHERE t.member_id = @member_id OR t.backup_member_id = @member_id
        ORDER BY d.id DESC
      `);

    const tasks = tasksRes.recordset.map((t) => ({
      ...t,
      notify_24h_sent: Boolean(t.notify_24h_sent),
      is_backup: t.member_id !== memberId && t.backup_member_id === memberId,
      change_history: safeParseJsonArray(t.change_history),
    }));

    return res.status(200).json({
      kpi_score: profileRes.recordset[0]?.kpi_score ?? 0,
      tasks,
      timesheets: timesheetsRes.recordset,
      deliverables: deliverablesRes.recordset.map((d) => ({
        ...d,
        security_checked: Boolean(d.security_checked),
      })),
    });
  } catch (error) {
    console.error('Lỗi tải không gian làm việc Member:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi tải công việc Member: ${error.message}`,
    });
  }
};

// 2. Member tiếp nhận / chuyển trạng thái Task ('Đang làm' hoặc 'Bị chặn' kèm blocked_reason)
const updateTaskStatusByMember = async (req, res) => {
  try {
    const memberId = getCurrentUserId(req.user);
    const taskId = Number(req.params.id);
    const nextStatus = (req.body.status || '').trim();
    const blockedReason = (req.body.blocked_reason || '').trim();

    // Member chỉ được chuyển sang 'Đang làm' hoặc 'Bị chặn' (nộp bài đi qua API deliverables)
    if (!['Đang làm', 'Bị chặn'].includes(nextStatus)) {
      return res.status(400).json({
        message: 'Member chỉ có thể tiếp nhận ("Đang làm") hoặc báo nghẽn ("Bị chặn"). Để nộp kết quả, vui lòng dùng chức năng Nộp kết quả.',
      });
    }
    if (nextStatus === 'Bị chặn' && !blockedReason) {
      return res.status(400).json({
        message: 'Bắt buộc nhập ghi chú giải trình nguyên nhân thiếu thông tin / điểm nghẽn / nguy cơ trễ hạn cho Manager.',
      });
    }

    const pool = await connectDB();
    const checkRes = await pool
      .request()
      .input('id', sql.Int, taskId)
      .input('member_id', sql.VarChar(20), memberId)
      .query(`
        SELECT id, task_name, status
        FROM dbo.[tasks]
        WHERE id = @id AND (member_id = @member_id OR backup_member_id = @member_id)
      `);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc được giao cho tài khoản của bạn.' });
    }

    const currentTask = checkRes.recordset[0];
    if (['Hoàn thành', 'Đã đóng'].includes(currentTask.status)) {
      return res.status(400).json({ message: 'Task này đã hoàn thành / đóng, không thể thay đổi trạng thái.' });
    }

    await pool
      .request()
      .input('id', sql.Int, taskId)
      .input('status', sql.NVarChar(50), nextStatus)
      .input('blocked_reason', sql.NVarChar(sql.MAX), nextStatus === 'Bị chặn' ? blockedReason : null)
      .query(`
        UPDATE dbo.[tasks]
        SET status = @status,
            blocked_reason = @blocked_reason
        WHERE id = @id
      `);

    return res.status(200).json({
      message:
        nextStatus === 'Đang làm'
          ? `Đã tiếp nhận và chuyển Task "${currentTask.task_name}" sang trạng thái Đang làm!`
          : `Đã báo trạng thái Bị chặn cho Manager kèm lý do giải trình.`,
    });
  } catch (error) {
    console.error('Lỗi cập nhật trạng thái Task:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi cập nhật Task: ${error.message}` });
  }
};

// 3. Bắt đầu đếm giờ làm việc (Start Timer)
const startTimesheetSession = async (req, res) => {
  try {
    const memberId = getCurrentUserId(req.user);
    const taskId = Number(req.body.task_id);
    const workNote = (req.body.work_note || '').trim() || null;

    if (!taskId) {
      return res.status(400).json({ message: 'Vui lòng chọn công việc (Task) cần ghi nhận giờ làm.' });
    }

    const pool = await connectDB();

    // Chặn chạy song song 2 phiên bấm giờ
    const runningRes = await pool
      .request()
      .input('member_id', sql.VarChar(20), memberId)
      .query(`SELECT TOP 1 id FROM dbo.[timesheets] WHERE member_id = @member_id AND end_time IS NULL`);

    if (runningRes.recordset.length > 0) {
      return res.status(400).json({
        message: 'Bạn đang có một phiên ghi giờ làm chưa kết thúc. Vui lòng dừng phiên hiện tại trước.',
      });
    }

    // Kiểm tra quyền sở hữu Task
    const taskRes = await pool
      .request()
      .input('id', sql.Int, taskId)
      .input('member_id', sql.VarChar(20), memberId)
      .query(`
        SELECT id, status FROM dbo.[tasks]
        WHERE id = @id AND (member_id = @member_id OR backup_member_id = @member_id)
      `);

    if (taskRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy Task được giao cho bạn.' });
    }
    if (['Hoàn thành', 'Đã đóng'].includes(taskRes.recordset[0].status)) {
      return res.status(400).json({ message: 'Task đã đóng, không thể ghi thêm giờ làm.' });
    }

    // Nếu Task đang ở 'Mới tạo', tự động tiếp nhận sang 'Đang làm'
    if (taskRes.recordset[0].status === 'Mới tạo') {
      await pool
        .request()
        .input('id', sql.Int, taskId)
        .query(`UPDATE dbo.[tasks] SET status = N'Đang làm' WHERE id = @id`);
    }

    await pool
      .request()
      .input('task_id', sql.Int, taskId)
      .input('member_id', sql.VarChar(20), memberId)
      .input('work_note', sql.NVarChar(sql.MAX), workNote)
      .query(`
        INSERT INTO dbo.[timesheets] (task_id, member_id, start_time, end_time, duration_hours, work_note)
        VALUES (@task_id, @member_id, GETDATE(), NULL, 0, @work_note)
      `);

    return res.status(201).json({ message: 'Đã bắt đầu bộ đếm thời gian làm việc!' });
  } catch (error) {
    console.error('Lỗi bắt đầu ghi giờ làm:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi bắt đầu ghi giờ: ${error.message}` });
  }
};

// 4. Dừng bộ đếm giờ làm việc (Stop Timer)
const stopTimesheetSession = async (req, res) => {
  try {
    const memberId = getCurrentUserId(req.user);
    const tsId = Number(req.params.id);
    const workNote = (req.body.work_note || '').trim();

    const pool = await connectDB();
    const checkRes = await pool
      .request()
      .input('id', sql.Int, tsId)
      .input('member_id', sql.VarChar(20), memberId)
      .query(`
        SELECT id, work_note FROM dbo.[timesheets]
        WHERE id = @id AND member_id = @member_id AND end_time IS NULL
      `);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy phiên ghi giờ đang chạy.' });
    }

    const finalNote = workNote || checkRes.recordset[0].work_note || 'Hoàn tất phiên làm việc';

    await pool
      .request()
      .input('id', sql.Int, tsId)
      .input('work_note', sql.NVarChar(sql.MAX), finalNote)
      .query(`
        UPDATE dbo.[timesheets]
        SET end_time = GETDATE(),
            duration_hours = ROUND(
              CASE
                WHEN DATEDIFF(SECOND, start_time, GETDATE()) < 36 THEN 0.01
                ELSE CAST(DATEDIFF(SECOND, start_time, GETDATE()) AS FLOAT) / 3600.0
              END,
              2
            ),
            work_note = @work_note
        WHERE id = @id
      `);

    return res.status(200).json({ message: 'Đã dừng bộ đếm và lưu tổng giờ công thực tế!' });
  } catch (error) {
    console.error('Lỗi dừng bộ đếm giờ:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi dừng phiên làm việc: ${error.message}` });
  }
};

// 5. Ghi nhận giờ làm thủ công (Manual Time Entry)
const logManualTimesheet = async (req, res) => {
  try {
    const memberId = getCurrentUserId(req.user);
    const taskId = Number(req.body.task_id);
    const durationHours = Number(req.body.duration_hours);
    const workNote = (req.body.work_note || '').trim();

    if (!taskId || !durationHours || durationHours <= 0 || durationHours > 24) {
      return res.status(400).json({
        message: 'Vui lòng chọn Task và nhập số giờ làm hợp lệ (từ 0.1 đến 24 giờ).',
      });
    }
    if (!workNote) {
      return res.status(400).json({ message: 'Vui lòng nhập ghi chú tóm tắt nội dung đã thực hiện.' });
    }

    const pool = await connectDB();
    const taskRes = await pool
      .request()
      .input('id', sql.Int, taskId)
      .input('member_id', sql.VarChar(20), memberId)
      .query(`
        SELECT id, status FROM dbo.[tasks]
        WHERE id = @id AND (member_id = @member_id OR backup_member_id = @member_id)
      `);

    if (taskRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy Task được giao cho bạn.' });
    }

    const minutes = Math.max(1, Math.round(durationHours * 60));

    await pool
      .request()
      .input('task_id', sql.Int, taskId)
      .input('member_id', sql.VarChar(20), memberId)
      .input('minutes', sql.Int, minutes)
      .input('duration_hours', sql.Float, Number(durationHours.toFixed(2)))
      .input('work_note', sql.NVarChar(sql.MAX), workNote)
      .query(`
        INSERT INTO dbo.[timesheets] (task_id, member_id, start_time, end_time, duration_hours, work_note)
        VALUES (@task_id, @member_id, DATEADD(MINUTE, -@minutes, GETDATE()), GETDATE(), @duration_hours, @work_note)
      `);

    return res.status(201).json({ message: `Đã ghi nhận ${durationHours} giờ làm việc vào Timesheet!` });
  } catch (error) {
    console.error('Lỗi ghi nhận Timesheet thủ công:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi lưu Timesheet: ${error.message}` });
  }
};

// 6. Tự kiểm tra bảo mật (Self-QA) & Nộp kết quả bàn giao (chuyển Task -> 'Chờ duyệt')
const submitDeliverable = async (req, res) => {
  try {
    const memberId = getCurrentUserId(req.user);
    const taskId = Number(req.params.id);
    const securityChecked =
      req.body.security_checked === true || req.body.security_checked === 'true';
    const linkInput = (req.body.file_url || '').trim();
    const uploadedPath = req.file
      ? `/uploads/deliverables/${req.uploadSubFolder}/${req.file.filename}`
      : '';
    const finalFileUrl = uploadedPath || linkInput;

    if (!securityChecked) {
      return res.status(400).json({
        message: 'Bắt buộc xác nhận đã tự kiểm tra tiêu chí, quyền truy cập File/Link và bảo mật (Self-QA).',
      });
    }
    if (!finalFileUrl) {
      return res.status(400).json({
        message: 'Vui lòng tải lên tệp kết quả hoặc dán đường dẫn sản phẩm bàn giao.',
      });
    }

    const pool = await connectDB();
    const taskRes = await pool
      .request()
      .input('id', sql.Int, taskId)
      .input('member_id', sql.VarChar(20), memberId)
      .query(`
        SELECT id, task_name, status FROM dbo.[tasks]
        WHERE id = @id AND (member_id = @member_id OR backup_member_id = @member_id)
      `);

    if (taskRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy Task được giao cho bạn.' });
    }
    if (['Hoàn thành', 'Đã đóng'].includes(taskRes.recordset[0].status)) {
      return res.status(400).json({ message: 'Task này đã hoàn tất / đóng.' });
    }

    await pool
      .request()
      .input('task_id', sql.Int, taskId)
      .input('file_url', sql.NVarChar(500), finalFileUrl)
      .input('security_checked', sql.Bit, 1)
      .input('qa_status', sql.NVarChar(50), 'Chờ duyệt')
      .query(`
        INSERT INTO dbo.[deliverables]
          (task_id, file_url, security_checked, qa_status, submitted_at)
        VALUES
          (@task_id, @file_url, @security_checked, @qa_status, GETDATE())
      `);

    await pool
      .request()
      .input('id', sql.Int, taskId)
      .query(`
        UPDATE dbo.[tasks]
        SET status = N'Chờ duyệt',
            blocked_reason = NULL
        WHERE id = @id
      `);

    return res.status(201).json({
      message: `Đã nộp kết quả cho "${taskRes.recordset[0].task_name}" và chuyển sang trạng thái Chờ Manager duyệt QA!`,
    });
  } catch (error) {
    console.error('Lỗi nộp kết quả bàn giao:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi nộp kết quả: ${error.message}` });
  }
};

// 7. Bàn giao mã nguồn & Đóng Task sau khi Manager duyệt QA 'Đạt'
const handoverAndCloseTask = async (req, res) => {
  try {
    const memberId = getCurrentUserId(req.user);
    const deliverableId = Number(req.params.id);
    const sourceCodeUrl = (req.body.source_code_url || '').trim();

    if (!sourceCodeUrl) {
      return res.status(400).json({
        message: 'Vui lòng nhập đường dẫn mã nguồn / tài liệu gốc trước khi đóng Task.',
      });
    }

    const pool = await connectDB();
    const checkRes = await pool
      .request()
      .input('id', sql.Int, deliverableId)
      .input('member_id', sql.VarChar(20), memberId)
      .query(`
        SELECT d.id, d.task_id, d.qa_status, t.task_name
        FROM dbo.[deliverables] d
        INNER JOIN dbo.[tasks] t ON d.task_id = t.id
        WHERE d.id = @id AND (t.member_id = @member_id OR t.backup_member_id = @member_id)
      `);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy bản bàn giao thuộc Task của bạn.' });
    }
    if (!['Đạt', 'Đạt QA'].includes(checkRes.recordset[0].qa_status)) {
      return res.status(400).json({
        message: 'Chỉ được bàn giao mã nguồn và đóng Task sau khi Manager đã duyệt QA Đạt.',
      });
    }

    await pool
      .request()
      .input('id', sql.Int, deliverableId)
      .input('source_code_url', sql.NVarChar(500), sourceCodeUrl)
      .query(`UPDATE dbo.[deliverables] SET source_code_url = @source_code_url WHERE id = @id`);

    await pool
      .request()
      .input('task_id', sql.Int, checkRes.recordset[0].task_id)
      .query(`UPDATE dbo.[tasks] SET status = N'Đã đóng' WHERE id = @task_id`);

    return res.status(200).json({
      message: `Đã bàn giao mã nguồn và đóng Task "${checkRes.recordset[0].task_name}" thành công!`,
    });
  } catch (error) {
    console.error('Lỗi bàn giao mã nguồn:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi đóng Task: ${error.message}` });
  }
};

module.exports = {
  getMemberWorkspace,
  updateTaskStatusByMember,
  startTimesheetSession,
  stopTimesheetSession,
  logManualTimesheet,
  submitDeliverable,
  handoverAndCloseTask,
};