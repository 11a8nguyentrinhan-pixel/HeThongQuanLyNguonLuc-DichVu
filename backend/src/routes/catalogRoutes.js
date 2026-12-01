const express = require('express');
const router = express.Router();
const {
  getAllCatalogsForAdmin,
  createCatalog,
  updateCatalog,
  toggleCatalogStatus,
} = require('../controllers/catalogController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');
const { uploadTemplateFile } = require('../middlewares/uploadMiddleware');

// Toàn bộ quản trị danh mục dịch vụ gốc & mẫu hợp đồng chỉ dành cho Admin
router.use(verifyToken, authorizeRoles('Admin'));

const handleTemplateUpload = (req, res, next) => {
  uploadTemplateFile.single('template_file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Lỗi tải lên tệp mẫu hợp đồng.' });
    }
    next();
  });
};

router.get('/', getAllCatalogsForAdmin);
router.post('/', handleTemplateUpload, createCatalog);
router.put('/:id', handleTemplateUpload, updateCatalog);
router.patch('/:id/status', toggleCatalogStatus);

module.exports = router;