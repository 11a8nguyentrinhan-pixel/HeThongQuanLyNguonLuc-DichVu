const express = require('express');
const router = express.Router();
const {
  getClientPayments,
  submitClientPayment,
  getAdminReconcileWorkspace,
  reconcilePaymentByAdmin,
  saveApiIntegrationConfig,
  testApiIntegrationConnection,
  getManagerPayments,
  resubmitPaymentProofByManager,
} = require('../controllers/paymentController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');
const { uploadPaymentProofFile } = require('../middlewares/uploadMiddleware');

router.use(verifyToken);

const handleProofUpload = (req, res, next) => {
  uploadPaymentProofFile.single('proof_file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Lỗi tải tệp chứng từ thanh toán.' });
    }
    next();
  });
};

const handleQrUpload = (req, res, next) => {
  uploadPaymentProofFile.single('qr_image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Lỗi tải ảnh mã QR cổng thanh toán.' });
    }
    next();
  });
};

// Nhóm Route THANH TOÁN CỦA CLIENT
router.get('/client/my', authorizeRoles('Client'), getClientPayments);
router.post('/client/:id/pay', authorizeRoles('Client'), handleProofUpload, submitClientPayment);
// Nhóm Route ĐỐI SOÁT THANH TOÁN & TÍCH HỢP CỔNG TT (Admin)
router.get('/admin/workspace', authorizeRoles('Admin'), getAdminReconcileWorkspace);
router.patch('/admin/:id/reconcile', authorizeRoles('Admin'), reconcilePaymentByAdmin);
router.post('/admin/integrations', authorizeRoles('Admin'), handleQrUpload, saveApiIntegrationConfig);
router.post('/admin/integrations/test', authorizeRoles('Admin'), testApiIntegrationConnection);
// Nhóm Route ĐIỀU PHỐI THANH TOÁN CỦA MANAGER
router.get('/manager/list', authorizeRoles('Manager'), getManagerPayments);
router.post('/manager/:id/resubmit-proof', authorizeRoles('Manager'), handleProofUpload, resubmitPaymentProofByManager);
module.exports = router;