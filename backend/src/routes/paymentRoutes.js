const express = require('express');
const router = express.Router();
const {
  getClientPayments,
  submitClientPayment,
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

// Nhóm Route THANH TOÁN CỦA CLIENT
router.get('/client/my', authorizeRoles('Client'), getClientPayments);
router.post('/client/:id/pay', authorizeRoles('Client'), handleProofUpload, submitClientPayment);

module.exports = router;