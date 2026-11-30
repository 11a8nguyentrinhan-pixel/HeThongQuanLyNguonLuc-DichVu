const express = require('express');
const router = express.Router();
const {
  getMemberWorkspace,
  updateTaskStatusByMember,
  startTimesheetSession,
  stopTimesheetSession,
  logManualTimesheet,
  submitDeliverable,
  handoverAndCloseTask,
} = require('../controllers/memberTaskController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');
const { uploadDeliverableFile } = require('../middlewares/uploadMiddleware');

router.use(verifyToken, authorizeRoles('Member'));

const handleDeliverableUpload = (req, res, next) => {
  uploadDeliverableFile.single('deliverable_file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Lỗi tải tệp sản phẩm.' });
    }
    next();
  });
};

router.get('/workspace', getMemberWorkspace);
router.patch('/tasks/:id/status', updateTaskStatusByMember);
router.post('/timesheets/start', startTimesheetSession);
router.patch('/timesheets/:id/stop', stopTimesheetSession);
router.post('/timesheets/manual', logManualTimesheet);
router.post('/tasks/:id/deliverables', handleDeliverableUpload, submitDeliverable);
router.patch('/deliverables/:id/handover', handoverAndCloseTask);

module.exports = router;