const { sql, connectDB } = require('../config/db');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

const{ sendStaffInvitationEmail, sendRoleUpdatedEmail } = require('../utils/emailService');
const { writeSystemLog, getClientIp}= require('../utils/auditLogger');
const { generateNextUserId }= require('../utils/userIdGenerator');

//1.ADMIN LẤY DANH SÁCH NHÂN SỰ NỘI BỘ (Manager & Member)
const getStaffList = async (req, res) => {
    try {
        const pool = await connectDB();
        const result = await pool.request().query(`
            SELECT 
                u.id,
                u.full_name,
                u.email,
                u.phone,
                u.status,
                u.created_at,
                r.role_name AS role
            FROM dbo.[users] u
            INNER JOIN dbo.[roles] r ON u.role_id = r.id
            WHERE r.role_name IN ('Manager', 'Member')
            ORDER BY u.id DESC
        `);

        return res.status(200).json({ staff: result.recordset });
    } catch (error) {
        console.error('Lỗi lấy danh sách nhân sự:', error);
        return res.status(500).json({ message: 'Lỗi máy chủ khi tải danh sách nhân sự.' });
    }
};

//2.ADMIN Tạo tài khoản cho nhân sự
const inviteStaff = async (req, res) => {
    try {
        const full_name = (req.body.full_name || req.body.fullname || '').trim();
        const email = (req.body.email || '').trim().toLowerCase();
        const phone = (req.body.phone || '0000000000').trim();
        const rawPassword = (req.body.password || '').trim();
        const role = req.body.role;

        if (!full_name || !email || !role) {
            return res.status(400).json({ message: 'Vui lòng nhập đầy đủ họ tên, email và vai trò.' });
        }

        if (!['Manager', 'Member'].includes(role)) {
            return res.status(400).json({ message: 'Chỉ được phép cấp quyền Manager hoặc Member.' });
        }

        const pool = await connectDB();
        //1. Check trung email
        const checkExist = await pool.request()
            .input('email', sql.VarChar, email)
            .query('SELECT id FROM dbo.[users] WHERE email = @email');

        if (checkExist.recordset.length > 0) {
            return res.status(409).json({ message: 'Email nhân sự này đã tồn tại trên hệ thống.' });
        }
        //2. Lấy role_id từ bảng dbo.roles
        const roleResult = await pool.request()
            .input('role_name', sql.NVarChar, role)
            .query('SELECT id FROM dbo.[roles] WHERE role_name = @role_name');

        if (roleResult.recordset.length === 0) {
            return res.status(400).json({ message: `Không tìm thấy vai trò ${role} trong bảng role.` });
        }
        // 3. Tự sinh mã nhân sự theo tiền tố (Manager -> mg02, Member -> mb02...)
        const prefix = role === 'Manager' ? 'mg' : 'mb';
        const lastIdRes = await pool
        .request()
        .input('prefixLike', sql.VarChar(20), `${prefix}%`)
        .query(`
            SELECT TOP 1 id
            FROM dbo.[users]
            WHERE id LIKE @prefixLike
            ORDER BY LEN(id) DESC, id DESC
        `);
        const lastNum = 
            lastIdRes.recordset.length > 0
            ? parseInt(lastIdRes.recordset[0].id.slice(prefix.length), 10) || 0
            : 0;
        const newId = `${prefix}${String(lastNum + 1).padStart(2, '0')}`;

        //4. Sinh mã kích hoạt 16 ký tự (khớp độ dài cột reset_code) và thời hạn 48 giờ
        const inviteToken = crypto.randomBytes(8).toString('hex');
        const inviteExpires = new Date(Date.now() + 48 * 60 * 60 * 1000);
        const initialPassword = rawPassword || 'Nori@123456';
        const hashedPassword = await bcrypt.hash(initialPassword, 10);

        //5. Lưu nhân sự mới vào dbo.users
        await pool.request()
            .input('id', sql.VarChar(20), newId)
            .input('role_id', sql.Int, roleResult.recordset[0].id)
            .input('full_name', sql.NVarChar(150), full_name)
            .input('email', sql.VarChar(150), email)
            .input('password', sql.VarChar(255), hashedPassword)
            .input('phone', sql.VarChar(25), phone)
            .input('reset_code', sql.VarChar(20), inviteToken)
            .input('reset_expires', sql.DateTime, inviteExpires)
            .input('status', sql.NVarChar(50), 'Chờ kích hoạt')
            .query(`
                INSERT INTO dbo.[users]
                    (id, role_id, full_name, email, password, phone, reset_code, reset_expires, status)
                VALUES
                    (@id, @role_id, @full_name, @email, @password, @phone, @reset_code, @reset_expires, @status)
            `);
        const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
        const activateUrl = `${clientUrl}/auth?activateToken=${inviteToken}&email=${encodeURIComponent(email)}`;

        const mailResult = await sendStaffInvitationEmail({
            toEmail: email,
            fullName: full_name,
            role,
            activateUrl,
            tempPassword: rawPassword ? initialPassword : null,
        });

        return res.status(201).json({ 
            message: mailResult.sent
                ? `Đã tạo tài khoản ${role} và gửi email mời kích hoạt tới ${email}!`
                : `Đã tạo tài khoản ${role} (Chờ kích hoạt). Chưa cấu hình SMTP nên link kích hoạt được in ở Terminal Backend.`,
            activateUrl: mailResult.sent ? undefined : activateUrl,
        });
    } catch (error) {
        console.error('Lỗi mời nhân sự:', error);
        return res.status(500).json({ message: 'Lỗi mời nhân sự.' });
    }
};
// ADMIN GỬI LẠI LIÊN KẾT MỜI (Khi quá hạn hoặc nhân sự chưa nhận được mail)
const resendInvite = async (req, res) => {
    try {
        const { id } = req.params;
        const pool = await connectDB();

        const result = await pool.request()
            .input('id', sql.VarChar(20), id)
            .query(`
                SELECT u.id, u.full_name, u.email, u.status, r.role_name AS role
                FROM dbo.[users] u
                INNER JOIN dbo.[roles] r ON u.role_id = r.id
                WHERE u.id = @id
            `);

        if (result.recordset.length === 0) {
            return res.status(404).json({ message: 'Không tìm thấy nhân sự.' });
        }

        const staff = result.recordset[0];
        if (staff.status !== 'Chờ kích hoạt') {
            return res.status(400).json({ message: 'Tài khoản này đã kích hoạt, không cần gửi lại lời mời.' });
        }

        const newToken = crypto.randomBytes(8).toString('hex');
        const newExpires = new Date(Date.now() + 48 * 60 * 60 * 1000);

        await pool.request()
            .input('id', sql.VarChar(20), id)
            .input('reset_code', sql.VarChar, newToken)
            .input('reset_expires', sql.DateTime, newExpires)
            .query('UPDATE dbo.[users] SET reset_code = @reset_code, reset_expires = @reset_expires WHERE id = @id');

        const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
        const activateUrl = `${clientUrl}/auth?activateToken=${newToken}&email=${encodeURIComponent(staff.email)}`;

        const mailResult = await sendStaffInvitationEmail({
            toEmail: staff.email,
            fullName: staff.full_name,
            role: staff.role,
            activateUrl,
        });

        return res.status(200).json({
            message: mailResult.sent
                ? `Đã gửi lại email kích hoạt tới ${staff.email}!`
                : `Đã tạo liên kết mời mới (xem link tại Terminal Backend).`,
        });
    } catch (error) {
        console.error('Lỗi gửi lại lời mời:', error);
        return res.status(500).json({ message: 'Lỗi máy chủ khi gửi lại lời mời.' });
    }
};
// ADMIN HỦY LỜI MỜI CHƯA KÍCH HOẠT
const cancelInvite = async (req, res) => {
    try {
        const { id } = req.params;
        const pool = await connectDB();

        const result = await pool.request()
            .input('id', sql.VarChar(20), id)
            .query("DELETE FROM dbo.[users] WHERE id = @id AND status = N'Chờ kích hoạt'");

        if (result.rowsAffected[0] === 0) {
            return res.status(400).json({ message: 'Chỉ có thể hủy tài khoản đang ở trạng thái Chờ kích hoạt.' });
        }

        return res.status(200).json({ message: 'Đã hủy lời mời và xóa bản ghi chờ kích hoạt.' });
    } catch (error) {
        console.error('Lỗi hủy lời mời:', error);
        return res.status(500).json({ message: 'Lỗi máy chủ khi hủy lời mời.' });
    }
};
// ADMIN KHÓA / KHÔI PHỤC TÀI KHOẢN
const updateStaffStatus = async (req, res) => {
    try {
        const targetId = String(req.params.id || '').trim();
        const currentAdminId = String(req.user?.id ?? req.user?.user_id ?? '').trim();
        const { action, reason, isEligible } = req.body;
        const clientIp = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1')
            .toString()
            .replace('::ffff:', '');

        if (!targetId) {
            return res.status(400).json({ message: 'Mã tài khoản nhân sự không hợp lệ.' });
        }

        if (!['lock', 'restore'].includes(action)) {
            return res.status(400).json({ message: 'Thao tác không hợp lệ.' });
        }

        if (!reason || !reason.trim()) {
            return res.status(400).json({ message: 'Vui lòng chọn hoặc nhập lý do thực hiện thao tác.' });
        }

        if (currentAdminId && currentAdminId === targetId) {
            return res.status(400).json({ message: 'Bạn không thể tự khóa tài khoản Quản trị viên của chính mình.' });
        }

        const pool = await connectDB();

        const staffResult = await pool.request()
            .input('id', sql.VarChar(20), targetId)
            .query(`
                SELECT u.id, u.full_name, u.email, u.status, r.role_name AS role
                FROM dbo.[users] u
                INNER JOIN dbo.[roles] r ON u.role_id = r.id
                WHERE u.id = @id
            `);

        if (staffResult.recordset.length === 0) {
            return res.status(404).json({ message: 'Không tìm thấy tài khoản nhân sự.' });
        }

        const staff = staffResult.recordset[0];

        if (action === 'lock') {
            await pool.request()
                .input('id', sql.VarChar(20), targetId)
                .input('status', sql.NVarChar(50), 'Đã khóa')
                .query('UPDATE dbo.[users] SET status = @status WHERE id = @id');

            await writeSystemLog(pool, {
                actorId: currentAdminId,
                category: 'Audit Trail',
                detail: `[Khóa tài khoản] Admin khóa TK ${staff.full_name} (${staff.id} - ${staff.email} - ${staff.role}). Lý do: ${reason.trim()}. Đã thu hồi phiên & bảo toàn lịch sử dự án cũ.`,
                ipAddress: clientIp,
            });

            return res.status(200).json({
                message: `Đã khóa tài khoản ${staff.full_name} (${staff.id}), thu hồi phiên đăng nhập tức thì và bảo toàn toàn bộ lịch sử công việc cũ.`,
            });
        }

        if (action === 'restore') {
            if (isEligible === false) {
                await writeSystemLog(pool, {
                    actorId: currentAdminId,
                    category: 'Audit Trail',
                    detail: `[Từ chối khôi phục] Giữ nguyên trạng thái khóa đối với ${staff.full_name} (${staff.id} - ${staff.email}). Lý do không đủ điều kiện: ${reason.trim()}.`,
                    ipAddress: clientIp,
                });

                return res.status(400).json({
                    message: `Đã từ chối khôi phục (không đủ điều kiện) và giữ nguyên trạng thái khóa cho ${staff.full_name}.`,
                });
            }

            await pool.request()
                .input('id', sql.VarChar(20), targetId)
                .input('status', sql.NVarChar(50), 'Active')
                .query('UPDATE dbo.[users] SET status = @status WHERE id = @id');

            await writeSystemLog(pool, {
                actorId: currentAdminId,
                category: 'Audit Trail',
                detail: `[Khôi phục tài khoản] Admin mở khóa Active & cấp lại quyền ${staff.role} cho ${staff.full_name} (${staff.id} - ${staff.email}). Căn cứ: ${reason.trim()}.`,
                ipAddress: clientIp,
            });

            return res.status(200).json({
                message: `Đã khôi phục tài khoản ${staff.full_name} (${staff.id}) sang trạng thái Active và cấp lại quyền ${staff.role}.`,
            });
        }
    } catch (error) {
        console.error('Lỗi khóa/khôi phục tài khoản:', error);
        return res.status(500).json({ message: `Lỗi máy chủ khi xử lý trạng thái tài khoản: ${error.message}` });
    }
};
// ADMIN CẬP NHẬT ROLE NHÂN SỰ (QUÉT XUNG ĐỘT QUYỀN & GHI AUDIT LOG)
// ADMIN CẬP NHẬT ROLE NHÂN SỰ (QUÉT XUNG ĐỘT QUYỀN & GHI AUDIT LOG)
const updateStaffRole = async (req, res) => {
  try {
    const targetId = String(req.params.id || '').trim();
    const currentAdminId = String(req.user?.id ?? req.user?.user_id ?? '').trim();
    const { newRole, reason, permissions = [] } = req.body;
    const clientIp =
      typeof getClientIp === 'function'
        ? getClientIp(req)
        : (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1')
            .toString()
            .replace('::ffff:', '');

    if (!targetId) {
      return res.status(400).json({ message: 'Mã nhân sự không hợp lệ.' });
    }
    if (!['Manager', 'Member'].includes(newRole)) {
      return res.status(400).json({ message: 'Vai trò mới chỉ được phép là Manager hoặc Member.' });
    }
    if (!reason || !reason.trim()) {
      return res.status(400).json({ message: 'Vui lòng nhập lý do cập nhật Role.' });
    }
    if (currentAdminId && currentAdminId === targetId) {
      return res.status(400).json({
        message: 'Không thể tự thay đổi Role của tài khoản Admin đang đăng nhập.',
      });
    }

    const pool = await connectDB();

    // 1. Lấy thông tin nhân sự hiện tại (dùng sql.VarChar(20))
    const userResult = await pool
      .request()
      .input('id', sql.VarChar(20), targetId)
      .query(`
        SELECT u.id, u.full_name, u.email, u.status, r.role_name AS currentRole
        FROM dbo.[users] u
        INNER JOIN dbo.[roles] r ON u.role_id = r.id
        WHERE u.id = @id
      `);

    if (userResult.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy nhân sự.' });
    }

    const staff = userResult.recordset[0];
    if (staff.status === 'Đã khóa') {
      return res.status(400).json({
        message: 'Tài khoản đang bị khóa. Vui lòng khôi phục tài khoản trước khi cập nhật Role.',
      });
    }

    // 2. QUÉT XUNG ĐỘT QUYỀN TRUY CẬP (Conflict Detection)
    const managerOnlyPerms = ['approve_qa', 'manage_contracts', 'reconcile_payment'];
    const conflictPerms = permissions.filter((p) => managerOnlyPerms.includes(p));

    if (newRole === 'Member' && conflictPerms.length > 0) {
      return res.status(409).json({
        conflict: true,
        message: `Xung đột phân quyền RBAC: Vai trò Member không được phép kiêm nhiệm quyền quản lý/kiểm duyệt (${conflictPerms.join(', ')}). Vui lòng bỏ chọn các quyền xung đột hoặc chọn Role Manager.`,
      });
    }

    // 2b. Xung đột công việc đang mở khi hạ quyền từ Manager -> Member (dùng sql.VarChar(20))
    if (staff.currentRole === 'Manager' && newRole === 'Member') {
      const activeWorkCheck = await pool
        .request()
        .input('manager_id', sql.VarChar(20), targetId)
        .query(`
          SELECT
            (CASE WHEN OBJECT_ID('dbo.projects', 'U') IS NOT NULL
              THEN (SELECT COUNT(*) FROM dbo.[projects] WHERE manager_id = @manager_id AND status NOT IN (N'Hoàn thành', N'Đã đóng', N'Đã hủy'))
              ELSE 0 END) AS open_projects,
            (CASE WHEN OBJECT_ID('dbo.service_requests', 'U') IS NOT NULL
              THEN (SELECT COUNT(*) FROM dbo.[service_requests] WHERE manager_id = @manager_id AND status NOT IN (N'Hoàn thành', N'Đã đóng', N'Từ chối', N'Đã hủy'))
              ELSE 0 END) AS open_requests
        `);

      const { open_projects, open_requests } = activeWorkCheck.recordset[0];
      if (open_projects > 0 || open_requests > 0) {
        return res.status(409).json({
          conflict: true,
          message: `Xung đột dữ liệu vận hành: ${staff.full_name} đang phụ trách ${open_projects} dự án và ${open_requests} yêu cầu dịch vụ chưa đóng. Vui lòng bàn giao cho Manager khác trước khi hạ xuống Member.`,
        });
      }
    }

    // 3. Lấy role_id mới từ bảng dbo.roles
    const roleResult = await pool
      .request()
      .input('role_name', sql.NVarChar(50), newRole)
      .query('SELECT id FROM dbo.[roles] WHERE role_name = @role_name');

    if (roleResult.recordset.length === 0) {
      return res.status(400).json({ message: `Không tìm thấy vai trò ${newRole} trong bảng roles.` });
    }

    const newRoleId = roleResult.recordset[0].id;

    // 4. Cập nhật Role mới vào dbo.users (dùng sql.VarChar(20) cho id)
    await pool
      .request()
      .input('id', sql.VarChar(20), targetId)
      .input('role_id', sql.Int, newRoleId)
      .query('UPDATE dbo.[users] SET role_id = @role_id WHERE id = @id');

    // 5. Ghi nhận vết thay đổi vào dbo.system_logs
    await writeSystemLog(pool, {
      actorId: currentAdminId,
      category: 'Audit Trail',
      detail: `[Cập nhật Role] Admin đổi vai trò của ${staff.full_name} (${staff.id} - ${staff.email}) từ ${staff.currentRole} sang ${newRole}. Lý do: ${reason.trim()}.`,
      ipAddress: clientIp,
    });

    // 6. Gửi Email thông báo cập nhật quyền cho nhân sự
    const mailResult = await sendRoleUpdatedEmail({
      toEmail: staff.email,
      fullName: staff.full_name,
      oldRole: staff.currentRole,
      newRole,
      reason: reason.trim(),
    });

    return res.status(200).json({
      message: mailResult?.sent
        ? `Đã cập nhật Role của ${staff.full_name} (${staff.id}) sang ${newRole}, ghi nhật ký và gửi email thông báo!`
        : `Đã cập nhật Role của ${staff.full_name} (${staff.id}) sang ${newRole} và ghi nhật ký kiểm toán.`,
    });
  } catch (error) {
    console.error('Lỗi cập nhật Role:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi cập nhật phân quyền: ${error.message}`,
    });
  }
};

module.exports={
    getStaffList,
    inviteStaff,
    resendInvite,
    cancelInvite,
    updateStaffStatus,
    updateStaffRole,
};