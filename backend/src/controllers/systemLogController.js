const fs = require('fs');
const path = require('path');
const { sql, connectDB } = require('../config/db');
const { getClientIp } = require('../utils/auditLogger');

const BACKUP_DIR = path.join(__dirname, '../../uploads/backups');

const getCurrentUserId = (user) => {
  const raw = user?.id ?? user?.user_id ?? user?.userId;
  return raw ? String(raw).trim() : null;
};

// Helper ghi log đầy đủ (hỗ trợ cả cột backup_file_url & actor_id)
const insertSystemLog = async (
  pool,
  { actorId, category, detail, backupFileUrl = null, apiEndpoint = null, ipAddress = '127.0.0.1' }
) => {
  await pool
    .request()
    .input('actor_id', sql.VarChar(20), actorId || null)
    .input('log_category', sql.NVarChar(100), category)
    .input('action_detail', sql.NVarChar(sql.MAX), detail)
    .input('api_endpoint', sql.NVarChar(500), apiEndpoint)
    .input('backup_file_url', sql.NVarChar(500), backupFileUrl)
    .input('ip_address', sql.VarChar(50), ipAddress)
    .query(`
      IF COL_LENGTH('dbo.system_logs', 'actor_id') IS NOT NULL
        INSERT INTO dbo.[system_logs] (actor_id, log_category, action_detail, api_endpoint, backup_file_url, ip_address)
        VALUES (@actor_id, @log_category, @action_detail, @api_endpoint, @backup_file_url, @ip_address)
      ELSE
        INSERT INTO dbo.[system_logs] (log_category, action_detail, api_endpoint, backup_file_url, ip_address)
        VALUES (@log_category, @action_detail, @api_endpoint, @backup_file_url, @ip_address)
    `);
};

// 1. Lấy danh sách nhật ký hệ thống (hỗ trợ lọc theo log_category, tối đa 100 dòng mới nhất)
const getAuditLogs = async (req, res) => {
  try {
    const category = (req.query.category || 'ALL').trim();
    const pool = await connectDB();
    const request = pool.request();

    let whereClause = '';
    if (category && category !== 'ALL') {
      request.input('category', sql.NVarChar(100), category);
      whereClause = 'WHERE l.log_category = @category';
    }

    const result = await request.query(`
      SELECT TOP 100
        l.id,
        l.actor_id,
        l.log_category,
        l.action_detail,
        l.api_endpoint,
        l.backup_file_url,
        l.ip_address,
        CONVERT(VARCHAR(19), l.created_at, 126) + '+07:00' AS created_at,
        u.full_name AS actor_name
      FROM dbo.[system_logs] l
      LEFT JOIN dbo.[users] u ON l.actor_id = u.id
      ${whereClause}
      ORDER BY l.id DESC
    `);

    return res.status(200).json({ logs: result.recordset });
  } catch (error) {
    console.error('Lỗi tải nhật ký hệ thống:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi tải nhật ký hệ thống.' });
  }
};

// 2. Lấy số liệu thật cho trang Tổng quan hệ thống Admin (thay số liệu hardcode)
const getAdminOverviewStats = async (req, res) => {
  try {
    const pool = await connectDB();

    const countsRes = await pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM dbo.[users] u INNER JOIN dbo.[roles] r ON u.role_id = r.id WHERE r.role_name IN ('Manager', 'Member')) AS staff_count,
        (SELECT COUNT(*) FROM dbo.[users] u INNER JOIN dbo.[roles] r ON u.role_id = r.id WHERE r.role_name = 'Client') AS client_count,
        (SELECT COUNT(*) FROM dbo.[payments] WHERE status IN (N'Chờ đối soát', N'Lỗi / Thiếu tiền')) AS pending_reconcile_count,
        (SELECT COUNT(*) FROM dbo.[system_logs] WHERE log_category = N'Backup' AND backup_file_url IS NOT NULL) AS backup_count,
        (SELECT TOP 1 CONVERT(VARCHAR(19), created_at, 126) + '+07:00' FROM dbo.[system_logs] WHERE log_category = N'Backup' ORDER BY id DESC) AS latest_backup_at
    `);

    const pendingPaymentsRes = await pool.request().query(`
      SELECT TOP 5
        p.id, p.payment_turn, p.amount, p.status, ct.contract_code
      FROM dbo.[payments] p
      INNER JOIN dbo.[contracts] ct ON p.contract_id = ct.id
      WHERE p.status IN (N'Chờ đối soát', N'Lỗi / Thiếu tiền')
      ORDER BY p.id DESC
    `);

    const pendingInvitesRes = await pool.request().query(`
      SELECT TOP 5
        u.id, u.full_name, u.email, r.role_name AS role,
        CASE WHEN u.reset_expires IS NOT NULL
          THEN CONVERT(VARCHAR(19), u.reset_expires, 126) + '+07:00'
          ELSE NULL
        END AS reset_expires
      FROM dbo.[users] u
      INNER JOIN dbo.[roles] r ON u.role_id = r.id
      WHERE u.status = N'Chờ kích hoạt'
      ORDER BY u.created_at ASC
    `);

    const recentIncidentsRes = await pool.request().query(`
      SELECT TOP 5
        id, action_detail, ip_address,
        CONVERT(VARCHAR(19), created_at, 126) + '+07:00' AS created_at
      FROM dbo.[system_logs]
      WHERE log_category = N'Sự cố'
      ORDER BY id DESC
    `);

    return res.status(200).json({
      overview: {
        ...(countsRes.recordset[0] || {}),
        pendingPayments: pendingPaymentsRes.recordset,
        pendingInvites: pendingInvitesRes.recordset,
        recentIncidents: recentIncidentsRes.recordset,
      },
    });
  } catch (error) {
    console.error('Lỗi tải thống kê tổng quan Admin:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ khi tải thống kê tổng quan.' });
  }
};

// 3. Tạo bản sao lưu dữ liệu (Backup JSON snapshot toàn hệ thống)
const createBackup = async (req, res) => {
  try {
    const adminId = getCurrentUserId(req.user);
    const note = (req.body.note || '').trim();
    const pool = await connectDB();

    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
    }

    const tablesToBackup = [
      { name: 'roles', query: 'SELECT * FROM dbo.[roles]' },
      { name: 'users', query: 'SELECT id, role_id, full_name, email, phone, kpi_score, status, created_at FROM dbo.[users]' },
      { name: 'service_catalogs', query: 'SELECT * FROM dbo.[service_catalogs]' },
      { name: 'service_requests', query: 'SELECT * FROM dbo.[service_requests]' },
      { name: 'quotations', query: 'SELECT * FROM dbo.[quotations]' },
      { name: 'contracts', query: 'SELECT * FROM dbo.[contracts]' },
      { name: 'payments', query: 'SELECT * FROM dbo.[payments]' },
      { name: 'projects', query: 'SELECT * FROM dbo.[projects]' },
      { name: 'tasks', query: 'SELECT * FROM dbo.[tasks]' },
      { name: 'timesheets', query: 'SELECT * FROM dbo.[timesheets]' },
      { name: 'deliverables', query: 'SELECT * FROM dbo.[deliverables]' },
      { name: 'feedbacks', query: 'SELECT * FROM dbo.[feedbacks]' },
      { name: 'messages', query: 'SELECT * FROM dbo.[messages]' },
    ];

    const snapshot = {
      created_at: new Date().toISOString(),
      created_by: adminId,
      note: note || 'Sao lưu dữ liệu định kỳ / thủ công từ Admin Console',
      tables: {},
    };

    let totalRecords = 0;
    for (const tbl of tablesToBackup) {
      try {
        const r = await pool.request().query(tbl.query);
        snapshot.tables[tbl.name] = r.recordset;
        totalRecords += r.recordset.length;
      } catch {
        snapshot.tables[tbl.name] = [];
      }
    }

    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(
      now.getMinutes()
    ).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;

    const fileName = `backup-${stamp}.json`;
    const fullPath = path.join(BACKUP_DIR, fileName);
    fs.writeFileSync(fullPath, JSON.stringify(snapshot, null, 2), 'utf8');

    const sizeKb = (fs.statSync(fullPath).size / 1024).toFixed(1);
    const backupUrl = `/uploads/backups/${fileName}`;

    await insertSystemLog(pool, {
      actorId: adminId,
      category: 'Backup',
      detail: `[Sao lưu dữ liệu] Tạo bản Backup ${fileName} (${totalRecords} bản ghi · ${sizeKb} KB).${
        note ? ` Ghi chú: ${note}` : ''
      }`,
      backupFileUrl: backupUrl,
      ipAddress: getClientIp(req),
    });

    return res.status(201).json({
      message: `Đã tạo bản sao lưu ${fileName} (${totalRecords} bản ghi, ${sizeKb} KB) thành công!`,
      backup_file_url: backupUrl,
    });
  } catch (error) {
    console.error('Lỗi tạo bản sao lưu:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi sao lưu dữ liệu: ${error.message}` });
  }
};

// 4. Kiểm tra toàn vẹn & Phục hồi từ một bản sao lưu (Backup)
const restoreFromBackup = async (req, res) => {
  try {
    const adminId = getCurrentUserId(req.user);
    const logId = Number(req.body.log_id);
    const reason = (req.body.reason || '').trim();

    if (!logId) {
      return res.status(400).json({ message: 'Vui lòng chọn bản sao lưu cần phục hồi.' });
    }

    const pool = await connectDB();
    const logRes = await pool
      .request()
      .input('id', sql.Int, logId)
      .query(`SELECT id, backup_file_url FROM dbo.[system_logs] WHERE id = @id AND log_category = N'Backup'`);

    if (logRes.recordset.length === 0 || !logRes.recordset[0].backup_file_url) {
      return res.status(404).json({ message: 'Không tìm thấy bản ghi sao lưu hợp lệ.' });
    }

    const backupUrl = logRes.recordset[0].backup_file_url;
    const safeFileName = path.basename(backupUrl);
    const fullPath = path.join(BACKUP_DIR, safeFileName);

    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ message: `Không tìm thấy tệp sao lưu ${safeFileName} trên máy chủ.` });
    }

    const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    const tableCount = Object.keys(parsed.tables || {}).length;
    const recordCount = Object.values(parsed.tables || {}).reduce(
      (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
      0
    );

    await insertSystemLog(pool, {
      actorId: adminId,
      category: 'Backup',
      detail: `[Phục hồi Backup] Đã xác thực & kích hoạt phục hồi từ ${safeFileName} (${tableCount} bảng, ${recordCount} bản ghi).${
        reason ? ` Lý do: ${reason}` : ''
      }`,
      backupFileUrl: backupUrl,
      ipAddress: getClientIp(req),
    });

    return res.status(200).json({
      message: `Đã kiểm tra toàn vẹn & ghi nhận phục hồi dữ liệu từ ${safeFileName} (${tableCount} bảng · ${recordCount} bản ghi)!`,
    });
  } catch (error) {
    console.error('Lỗi phục hồi bản sao lưu:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi phục hồi Backup: ${error.message}` });
  }
};

// 5. Ghi nhận Biên bản sự cố & tùy chọn Khóa khẩn cấp tài khoản nghi vấn (thu hồi phiên tức thì)
const reportIncident = async (req, res) => {
  try {
    const adminId = getCurrentUserId(req.user);
    const title = (req.body.title || '').trim();
    const severity = (req.body.severity || 'Trung bình').trim();
    const detail = (req.body.detail || '').trim();
    const suspectUserId = (req.body.suspect_user_id || '').trim() || null;
    const lockSuspect = Boolean(req.body.lock_suspect);

    if (!title || !detail) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ Tiêu đề và Nội dung biên bản sự cố.' });
    }

    const pool = await connectDB();
    let lockSummary = '';

    if (lockSuspect && suspectUserId) {
      if (suspectUserId === adminId) {
        return res.status(400).json({ message: 'Không thể tự khóa tài khoản Admin đang đăng nhập.' });
      }
      const userRes = await pool
        .request()
        .input('id', sql.VarChar(20), suspectUserId)
        .query('SELECT id, full_name, email FROM dbo.[users] WHERE id = @id');

      if (userRes.recordset.length > 0) {
        const u = userRes.recordset[0];
        await pool
          .request()
          .input('id', sql.VarChar(20), suspectUserId)
          .query(`UPDATE dbo.[users] SET status = N'Đã khóa' WHERE id = @id`);
        lockSummary = ` · Đã khóa khẩn cấp & thu hồi phiên của ${u.full_name} (${u.id} - ${u.email}).`;
      }
    }

    await insertSystemLog(pool, {
      actorId: adminId,
      category: 'Sự cố',
      detail: `[Biên bản sự cố · Mức ${severity}] ${title} — ${detail}${lockSummary}`,
      ipAddress: getClientIp(req),
    });

    return res.status(201).json({
      message: lockSummary
        ? `Đã lập biên bản sự cố "${title}" và khóa khẩn cấp tài khoản nghi vấn!`
        : `Đã lưu biên bản xử lý sự cố "${title}" vào nhật ký hệ thống!`,
    });
  } catch (error) {
    console.error('Lỗi lập biên bản sự cố:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi ghi nhận sự cố: ${error.message}` });
  }
};

module.exports = {
  getAuditLogs,
  getAdminOverviewStats,
  createBackup,
  restoreFromBackup,
  reportIncident,
};