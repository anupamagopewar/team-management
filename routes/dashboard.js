const express = require("express");
const db = require("../database/db");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", authMiddleware, (req, res) => {
  const accessFilter = req.user.role === "Administrator"
    ? ""
    : "AND EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.user_id = ?)";
  const values = req.user.role === "Administrator" ? [] : [req.user.id];
  const projects = db.prepare(`
    SELECT count(*) AS count FROM projects p WHERE 1 = 1 ${accessFilter}
  `).get(...values).count;

  const stats = db.prepare(`
    SELECT
      count(t.id) AS totalTasks,
      sum(CASE WHEN t.status = 'Completed' THEN 1 ELSE 0 END) AS completedTasks,
      sum(CASE WHEN t.status = 'Open' THEN 1 ELSE 0 END) AS pendingTasks,
      sum(CASE WHEN t.status = 'In Progress' THEN 1 ELSE 0 END) AS inProgressTasks,
      sum(CASE WHEN t.assigned_to = ? THEN 1 ELSE 0 END) AS assignedToMe
    FROM tasks t
    JOIN projects p ON p.id = t.project_id
    WHERE 1 = 1 ${accessFilter}
  `).get(req.user.id, ...values);

  return res.json({
    totalProjects: projects,
    totalTasks: stats.totalTasks || 0,
    completedTasks: stats.completedTasks || 0,
    pendingTasks: stats.pendingTasks || 0,
    inProgressTasks: stats.inProgressTasks || 0,
    assignedToMe: stats.assignedToMe || 0,
  });
});

module.exports = router;
