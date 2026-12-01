const multer = require('multer');
const path = require('path');
const fs = require('fs');
const contractUploadDir = path.join(__dirname, '../../uploads/contracts');

const uploadDir = path.join(__dirname, '../../uploads/requests');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Giải mã tên file tiếng Việt từ latin1 -> utf8 (tránh lỗi ký tự ở Multer)
const decodeOriginalName = (rawName = '') => {
  if ([...rawName].some((ch) => ch.charCodeAt(0) > 255)) {
    return rawName;
  }
  const decoded = Buffer.from(rawName, 'latin1').toString('utf8');
  return decoded.includes('\uFFFD') ? rawName : decoded;
};

// Giữ nguyên tên gốc, chỉ thay các ký tự Windows cấm trong tên file (\ / : * ? " < > |)
const sanitizeFileName = (rawName) => {
  const decoded = decodeOriginalName(rawName);
  const baseName = path.basename(decoded).replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim();
  return baseName || `tep-dinh-kem-${Date.now()}`;
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const subFolder = `${Date.now()}-${Math.round(Math.random() * 1e4)}`;
    const targetDir = path.join(uploadDir, subFolder);
    fs.mkdirSync(targetDir, { recursive: true });
    req.uploadSubFolder = subFolder; // Truyền tên thư mục con sang Controller
    cb(null, targetDir);
  },
  filename: (req, file, cb) => {
    cb(null, sanitizeFileName(file.originalname));
  },
});

const allowedExt = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.png', '.jpg', '.jpeg', '.zip'];

const uploadRequestFile = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(decodeOriginalName(file.originalname)).toLowerCase();
    if (!allowedExt.includes(ext)) {
      return cb(new Error('Định dạng tệp không được hỗ trợ (chỉ nhận PDF, Word, Excel, Ảnh, ZIP).'));
    }
    cb(null, true);
  },
});
//
if (!fs.existsSync(contractUploadDir)) {
  fs.mkdirSync(contractUploadDir, { recursive: true });
}
const contractStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const subFolder = `${Date.now()}-${Math.round(Math.random() * 1e4)}`;
    const targetDir = path.join(contractUploadDir, subFolder);
    fs.mkdirSync(targetDir, { recursive: true });
    req.uploadSubFolder = subFolder;
    cb(null, targetDir);
  },
  filename: (req, file, cb) => cb(null, sanitizeFileName(file.originalname)),
});

const uploadContractFile = multer({
  storage: contractStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(decodeOriginalName(file.originalname)).toLowerCase();
    if (!allowedExt.includes(ext)) {
      return cb(new Error('Định dạng tệp không được hỗ trợ (chỉ nhận PDF, Word, Excel, Ảnh, ZIP).'));
    }
    cb(null, true);
  },
});

const deliverableUploadDir = path.join(__dirname, '../../uploads/deliverables');
if (!fs.existsSync(deliverableUploadDir)) {
  fs.mkdirSync(deliverableUploadDir, { recursive: true });
}

const deliverableStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const subFolder = `${Date.now()}-${Math.round(Math.random() * 1e4)}`;
    const targetDir = path.join(deliverableUploadDir, subFolder);
    fs.mkdirSync(targetDir, { recursive: true });
    req.uploadSubFolder = subFolder;
    cb(null, targetDir);
  },
  filename: (req, file, cb) => cb(null, sanitizeFileName(file.originalname)),
});

const uploadDeliverableFile = multer({
  storage: deliverableStorage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(decodeOriginalName(file.originalname)).toLowerCase();
    if (!allowedExt.includes(ext)) {
      return cb(new Error('Định dạng tệp không được hỗ trợ (chỉ nhận PDF, Word, Excel, Ảnh, ZIP).'));
    }
    cb(null, true);
  },
});

const templateUploadDir = path.join(__dirname, '../../uploads/templates');
if (!fs.existsSync(templateUploadDir)) {
  fs.mkdirSync(templateUploadDir, { recursive: true });
}

const templateStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const subFolder = `${Date.now()}-${Math.round(Math.random() * 1e4)}`;
    const targetDir = path.join(templateUploadDir, subFolder);
    fs.mkdirSync(targetDir, { recursive: true });
    req.uploadSubFolder = subFolder;
    cb(null, targetDir);
  },
  filename: (req, file, cb) => cb(null, sanitizeFileName(file.originalname)),
});

const uploadTemplateFile = multer({
  storage: templateStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(decodeOriginalName(file.originalname)).toLowerCase();
    if (!allowedExt.includes(ext)) {
      return cb(new Error('Định dạng tệp không được hỗ trợ (chỉ nhận PDF, Word, Excel, Ảnh, ZIP).'));
    }
    cb(null, true);
  },
});

//Upload chứng từ thanh toán
const paymentUploadDir = path.join(__dirname, '../../uploads/payments');
if (!fs.existsSync(paymentUploadDir)) {
  fs.mkdirSync(paymentUploadDir, { recursive: true });
}

const paymentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const subFolder = `${Date.now()}-${Math.round(Math.random() * 1e4)}`;
    const targetDir = path.join(paymentUploadDir, subFolder);
    fs.mkdirSync(targetDir, { recursive: true });
    req.uploadSubFolder = subFolder;
    cb(null, targetDir);
  },
  filename: (req, file, cb) => cb(null, sanitizeFileName(file.originalname)),
});

const uploadPaymentProofFile = multer({
  storage: paymentStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(decodeOriginalName(file.originalname)).toLowerCase();
    if (!allowedExt.includes(ext)) {
      return cb(new Error('Định dạng tệp chứng từ không được hỗ trợ (chỉ nhận PDF, Ảnh, Word, ZIP).'));
    }
    cb(null, true);
  },
});
module.exports = { uploadRequestFile, uploadContractFile, uploadDeliverableFile, uploadTemplateFile, uploadPaymentProofFile };