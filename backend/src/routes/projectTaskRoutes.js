const express = require('express');
const router = express.Router();
const {
  getManagerProjectWorkspace,
  createProjectFromContract,
  updateProject,
  createTask,
  updateTaskWithHistory,
} = require('../controllers/projectTaskController');
const {
  getManagerMonitorData,
  resolveBlockedOrAssignBackup,
  adjustTaskKpi,
  updateWeeklyRiskAssessment,
} = require('../controllers/managerMonitorController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

router.use(verifyToken);

// Nhóm Route của MANAGER (Dự án & Phân công Task)
router.get('/manager/workspace', authorizeRoles('Manager'), getManagerProjectWorkspace);
router.post('/manager/projects', authorizeRoles('Manager'), createProjectFromContract);
router.patch('/manager/projects/:id', authorizeRoles('Manager'), updateProject);
router.post('/manager/tasks', authorizeRoles('Manager'), createTask);
router.patch('/manager/tasks/:id', authorizeRoles('Manager'), updateTaskWithHistory);

// Nhóm Route GIÁM SÁT KANBAN, TIMESHEET & KPI (Manager)
router.get('/manager/monitor/data', authorizeRoles('Manager'), getManagerMonitorData);
router.patch('/manager/monitor/tasks/:id/resolve', authorizeRoles('Manager'), resolveBlockedOrAssignBackup);
router.patch('/manager/monitor/tasks/:id/kpi', authorizeRoles('Manager'), adjustTaskKpi);
router.patch('/manager/monitor/projects/:id/risk', authorizeRoles('Manager'), updateWeeklyRiskAssessment);
module.exports = router;