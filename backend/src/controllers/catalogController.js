const { sql, connectDB } = require('../config/db');
const { writeSystemLog, getClientIp } = require('../utils/auditLogger');

const getCurrentUserId = (user) => {
  const raw = user?.id ?? user?.user_id ?? user?.userId;
  return raw ? String(raw).trim() : null;
};

const formatVnd = (amount) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(amount || 0));

// 1. Lấy toàn bộ danh mục gói dịch vụ (kèm số lượng đơn đã đặt để chứng minh bảo toàn lịch sử)
const getAllCatalogsForAdmin = async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT
        sc.id,
        sc.service_name,
        sc.description,
        sc.base_price,
        sc.contract_template,
        sc.status,
        sc.updated_by,
        u.full_name AS updated_by_name,
        CASE WHEN sc.updated_at IS NOT NULL
          THEN CONVERT(VARCHAR(19), sc.updated_at, 126) + '+07:00'
          ELSE NULL
        END AS updated_at,
        (SELECT COUNT(*) FROM dbo.[service_requests] sr WHERE sr.service_id = sc.id) AS request_count
      FROM dbo.[service_catalogs] sc
      LEFT JOIN dbo.[users] u ON sc.updated_by = u.id
      ORDER BY
        CASE WHEN sc.status IN (N'Đang hoạt động', 'Active') THEN 1 ELSE 2 END,
        sc.id DESC
    `);

    return res.status(200).json({ catalogs: result.recordset });
  } catch (error) {
    console.error('Lỗi tải danh mục dịch vụ (Admin):', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi tải danh mục dịch vụ: ${error.message}`,
    });
  }
};

// 2. Thêm mới gói dịch vụ gốc, biểu phí chuẩn & mẫu hợp đồng
const createCatalog = async (req, res) => {
  try {
    const adminId = getCurrentUserId(req.user);
    const serviceName = (req.body.service_name || '').trim();
    const description = (req.body.description || '').trim();
    const basePrice = Number(req.body.base_price);
    const status = (req.body.status || 'Đang hoạt động').trim();
    const templateInput = (req.body.contract_template || '').trim();

    const uploadedPath = req.file
      ? `/uploads/templates/${req.uploadSubFolder}/${req.file.filename}`
      : '';
    const contractTemplate = uploadedPath || templateInput;

    if (!serviceName || !description) {
      return res.status(400).json({
        message: 'Vui lòng nhập đầy đủ Tên gói dịch vụ và Mô tả phạm vi tiêu chuẩn.',
      });
    }
    if (Number.isNaN(basePrice) || basePrice <= 0) {
      return res.status(400).json({
        message: 'Biểu phí chuẩn (base_price) phải là số dương lớn hơn 0.',
      });
    }
    if (!contractTemplate) {
      return res.status(400).json({
        message: 'Vui lòng tải lên tệp mẫu hợp đồng chuẩn (.docx / .pdf) hoặc nhập đường dẫn mẫu.',
      });
    }
    if (!['Đang hoạt động', 'Ẩn / Ngưng cung cấp'].includes(status)) {
      return res.status(400).json({ message: 'Trạng thái gói dịch vụ không hợp lệ.' });
    }

    const pool = await connectDB();

    // Kiểm tra trùng tên gói dịch vụ
    const dupCheck = await pool
      .request()
      .input('service_name', sql.NVarChar(200), serviceName)
      .query(`SELECT id FROM dbo.[service_catalogs] WHERE LOWER(LTRIM(RTRIM(service_name))) = LOWER(@service_name)`);

    if (dupCheck.recordset.length > 0) {
      return res.status(409).json({
        message: `Tên gói dịch vụ "${serviceName}" đã tồn tại trên hệ thống.`,
      });
    }

    const insertRes = await pool
      .request()
      .input('service_name', sql.NVarChar(200), serviceName)
      .input('description', sql.NVarChar(sql.MAX), description)
      .input('base_price', sql.Decimal(18, 2), basePrice)
      .input('contract_template', sql.NVarChar(500), contractTemplate)
      .input('status', sql.NVarChar(50), status)
      .input('updated_by', sql.VarChar(20), adminId)
      .query(`
        INSERT INTO dbo.[service_catalogs]
          (service_name, description, base_price, contract_template, status, updated_at, updated_by)
        VALUES
          (@service_name, @description, @base_price, @contract_template, @status, GETDATE(), @updated_by);
        SELECT SCOPE_IDENTITY() AS id;
      `);

    const newId = insertRes.recordset[0]?.id;

    // Ghi nhật ký kiểm toán Audit Trail
    try {
      await writeSystemLog(pool, {
        actorId: adminId,
        category: 'Audit Trail',
        detail: `Thêm mới gói dịch vụ #CAT-${String(newId).padStart(3, '0')} "${serviceName}" · Giá chuẩn: ${formatVnd(basePrice)} · Trạng thái: ${status}`,
        ipAddress: getClientIp(req),
      });
    } catch (logErr) {
      console.error('Cảnh báo ghi Audit Log danh mục:', logErr.message);
    }

    return res.status(201).json({
      message: `Đã thêm mới gói dịch vụ "${serviceName}" và đồng bộ lên Client Portal!`,
      catalogId: newId,
    });
  } catch (error) {
    console.error('Lỗi thêm mới gói dịch vụ:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi thêm gói dịch vụ: ${error.message}` });
  }
};

// 3. Cập nhật gói dịch vụ, biểu phí & mẫu hợp đồng (KHÔNG ghi đè snapshot_price ở service_requests)
const updateCatalog = async (req, res) => {
  try {
    const adminId = getCurrentUserId(req.user);
    const catalogId = Number(req.params.id);
    const serviceName = (req.body.service_name || '').trim();
    const description = (req.body.description || '').trim();
    const basePrice = Number(req.body.base_price);
    const status = (req.body.status || '').trim();
    const templateInput = (req.body.contract_template || '').trim();

    if (!serviceName || !description) {
      return res.status(400).json({
        message: 'Tên gói dịch vụ và Mô tả phạm vi không được để trống.',
      });
    }
    if (Number.isNaN(basePrice) || basePrice <= 0) {
      return res.status(400).json({
        message: 'Biểu phí chuẩn (base_price) phải là số dương lớn hơn 0.',
      });
    }

    const pool = await connectDB();
    const existingRes = await pool
      .request()
      .input('id', sql.Int, catalogId)
      .query(`SELECT id, service_name, base_price, contract_template, status FROM dbo.[service_catalogs] WHERE id = @id`);

    if (existingRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy gói dịch vụ cần cập nhật.' });
    }

    const oldItem = existingRes.recordset[0];

    // Kiểm tra trùng tên với gói khác
    const dupCheck = await pool
      .request()
      .input('id', sql.Int, catalogId)
      .input('service_name', sql.NVarChar(200), serviceName)
      .query(`
        SELECT id FROM dbo.[service_catalogs]
        WHERE LOWER(LTRIM(RTRIM(service_name))) = LOWER(@service_name)
          AND id <> @id
      `);

    if (dupCheck.recordset.length > 0) {
      return res.status(409).json({ message: `Tên gói dịch vụ "${serviceName}" đã tồn tại.` });
    }

    const uploadedPath = req.file
      ? `/uploads/templates/${req.uploadSubFolder}/${req.file.filename}`
      : '';
    const finalTemplate = uploadedPath || templateInput || oldItem.contract_template;
    const finalStatus = ['Đang hoạt động', 'Ẩn / Ngưng cung cấp'].includes(status)
      ? status
      : oldItem.status;

    await pool
      .request()
      .input('id', sql.Int, catalogId)
      .input('service_name', sql.NVarChar(200), serviceName)
      .input('description', sql.NVarChar(sql.MAX), description)
      .input('base_price', sql.Decimal(18, 2), basePrice)
      .input('contract_template', sql.NVarChar(500), finalTemplate)
      .input('status', sql.NVarChar(50), finalStatus)
      .input('updated_by', sql.VarChar(20), adminId)
      .query(`
        UPDATE dbo.[service_catalogs]
        SET service_name = @service_name,
            description = @description,
            base_price = @base_price,
            contract_template = @contract_template,
            status = @status,
            updated_at = GETDATE(),
            updated_by = @updated_by
        WHERE id = @id
      `);

    const priceChanged = Number(oldItem.base_price) !== basePrice;
    try {
      await writeSystemLog(pool, {
        actorId: adminId,
        category: 'Audit Trail',
        detail: `Cập nhật gói dịch vụ #CAT-${String(catalogId).padStart(3, '0')} "${serviceName}"${
          priceChanged
            ? ` · Đổi giá: ${formatVnd(oldItem.base_price)} → ${formatVnd(basePrice)} (Giữ nguyên snapshot_price các yêu cầu cũ)`
            : ''
        }`,
        ipAddress: getClientIp(req),
      });
    } catch (logErr) {
      console.error('Cảnh báo ghi Audit Log cập nhật danh mục:', logErr.message);
    }

    return res.status(200).json({
      message: priceChanged
        ? `Đã cập nhật gói "${serviceName}" với giá mới ${formatVnd(basePrice)}. Toàn bộ yêu cầu Client đã đặt trước đó vẫn giữ nguyên giá gốc (snapshot_price)!`
        : `Đã cập nhật cấu hình gói dịch vụ "${serviceName}" thành công!`,
    });
  } catch (error) {
    console.error('Lỗi cập nhật gói dịch vụ:', error);
    return res.status(500).json({ message: `Lỗi máy chủ khi cập nhật gói dịch vụ: ${error.message}` });
  }
};

// 4. Ẩn / Ngưng cung cấp hoặc Mở lại gói dịch vụ (Không xóa cứng để bảo toàn lịch sử đơn hàng)
const toggleCatalogStatus = async (req, res) => {
  try {
    const adminId = getCurrentUserId(req.user);
    const catalogId = Number(req.params.id);
    const nextStatus = (req.body.status || '').trim();

    if (!['Đang hoạt động', 'Ẩn / Ngưng cung cấp'].includes(nextStatus)) {
      return res.status(400).json({
        message: 'Trạng thái chỉ được phép là "Đang hoạt động" hoặc "Ẩn / Ngưng cung cấp".',
      });
    }

    const pool = await connectDB();
    const checkRes = await pool
      .request()
      .input('id', sql.Int, catalogId)
      .query(`SELECT id, service_name, status FROM dbo.[service_catalogs] WHERE id = @id`);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy gói dịch vụ này.' });
    }

    const item = checkRes.recordset[0];

    await pool
      .request()
      .input('id', sql.Int, catalogId)
      .input('status', sql.NVarChar(50), nextStatus)
      .input('updated_by', sql.VarChar(20), adminId)
      .query(`
        UPDATE dbo.[service_catalogs]
        SET status = @status,
            updated_at = GETDATE(),
            updated_by = @updated_by
        WHERE id = @id
      `);

    try {
      await writeSystemLog(pool, {
        actorId: adminId,
        category: 'Audit Trail',
        detail: `${
          nextStatus === 'Ẩn / Ngưng cung cấp' ? 'Ẩn / Ngưng cung cấp' : 'Mở bán lại'
        } gói dịch vụ #CAT-${String(catalogId).padStart(3, '0')} "${item.service_name}" (Đồng bộ Client Portal)`,
        ipAddress: getClientIp(req),
      });
    } catch (logErr) {
      console.error('Cảnh báo ghi Audit Log đổi trạng thái danh mục:', logErr.message);
    }

    return res.status(200).json({
      message:
        nextStatus === 'Ẩn / Ngưng cung cấp'
          ? `Đã ẩn gói "${item.service_name}" khỏi Client Portal (vẫn bảo toàn lịch sử đơn đã đặt).`
          : `Đã mở lại gói "${item.service_name}" trên Client Portal!`,
    });
  } catch (error) {
    console.error('Lỗi đổi trạng thái gói dịch vụ:', error);
    return res.status(500).json({
      message: `Lỗi máy chủ khi đổi trạng thái gói dịch vụ: ${error.message}`,
    });
  }
};

module.exports = {
  getAllCatalogsForAdmin,
  createCatalog,
  updateCatalog,
  toggleCatalogStatus,
};