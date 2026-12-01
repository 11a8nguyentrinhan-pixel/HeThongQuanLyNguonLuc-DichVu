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
const {
  getManagerQaWorkspace,
  reviewDeliverableByManager,
  handleClientFeedback,
  closeProjectByManager,
} = require('../controllers/managerQaController');
const {
  getClientProjects,
  getProjectMessages,
  sendProjectMessage,
} = require('../controllers/clientProjectController');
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
// Nhóm Route KIỂM DUYỆT QA, PHẢN HỒI CLIENT & ĐÓNG DỰ ÁN (Manager)
router.get('/manager/qa/workspace', authorizeRoles('Manager'), getManagerQaWorkspace);
router.patch('/manager/qa/deliverables/:id/review', authorizeRoles('Manager'), reviewDeliverableByManager);
router.patch('/manager/qa/feedbacks/:id', authorizeRoles('Manager'), handleClientFeedback);
router.patch('/manager/qa/projects/:id/close', authorizeRoles('Manager'), closeProjectByManager);
// Nhóm Route DỰ ÁN CỦA CLIENT & TRAO ĐỔI TIẾN ĐỘ (Client <-> Manager)
router.get('/client/my', authorizeRoles('Client'), getClientProjects);
router.get('/:id/messages', authorizeRoles('Client', 'Manager'), getProjectMessages);
router.post('/:id/messages', authorizeRoles('Client', 'Manager'), sendProjectMessage);
module.exports = router;