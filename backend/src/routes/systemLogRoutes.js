const express = require('express');
const router = express.Router();
const {
  getAuditLogs,
  getAdminOverviewStats,
  createBackup,
  restoreFromBackup,
  reportIncident,
} = require('../controllers/systemLogController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

router.use(verifyToken, authorizeRoles('Admin'));

router.get('/', getAuditLogs);
router.get('/overview', getAdminOverviewStats);
router.post('/backup', createBackup);
router.post('/restore', restoreFromBackup);
router.post('/incidents', reportIncident);

module.exports = router;