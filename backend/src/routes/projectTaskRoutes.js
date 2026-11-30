const express = require('express');
const router = express.Router();
const {
  getManagerProjectWorkspace,
  createProjectFromContract,
  updateProject,
  createTask,
  updateTaskWithHistory,
} = require('../controllers/projectTaskController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

router.use(verifyToken);

// Nhóm Route của MANAGER (Dự án & Phân công Task)
router.get('/manager/workspace', authorizeRoles('Manager'), getManagerProjectWorkspace);
router.post('/manager/projects', authorizeRoles('Manager'), createProjectFromContract);
router.patch('/manager/projects/:id', authorizeRoles('Manager'), updateProject);
router.post('/manager/tasks', authorizeRoles('Manager'), createTask);
router.patch('/manager/tasks/:id', authorizeRoles('Manager'), updateTaskWithHistory);

module.exports = router;