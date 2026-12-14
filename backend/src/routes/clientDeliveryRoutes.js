const express = require('express');
const router = express.Router();
const {
  getClientDeliverables,
  submitClientFeedback,
  confirmClientAcceptance,
} = require('../controllers/clientDeliveryController');

// Thay tên middleware xác thực cho khớp với các file routes khác trong dự án của bạn
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

router.use(verifyToken, authorizeRoles('Client'));

router.get('/', getClientDeliverables);
router.post('/:id/feedback', submitClientFeedback);
router.post('/:id/accept', confirmClientAcceptance);

module.exports = router;