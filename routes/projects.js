const express = require("express");
const db = require("../database/db");
const authMiddleware = require("../middleware/authMiddleware");
const { canManageProject, canViewProject } = require("../middleware/authorization");

const router = express.Router();
router.use(authMiddleware);

function parseId(value) {
  const text = String(value);
  if (!/^[1-9]\d*$/.test(text)) return null;
  const id = Number(text);
  return Number.isSafeInteger(id) ? id : null;
}

function findProjectForRequest(req, res, projectId, manage) {
  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId);
  if (!project) {
    res.status(404).json({ message: "Project not found." });
    return null;
  }
  const allowed = manage
    ? canManageProject(req.user, projectId)
    : canViewProject(req.user, projectId);
  if (!allowed) {
    res.status(403).json({ message: "You do not have access to this project." });
    return null;
  }
  return project;
}

router.get("/", (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const values = [];
  let where = "";

  if (req.user.role !== "Administrator") {
    where = "WHERE EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.user_id = ?)";
    values.push(req.user.id);
  }
  if (search) {
    where += where ? " AND" : " WHERE";
    where += " (p.name LIKE ? OR p.description LIKE ?)";
    values.push(`%${search}%`, `%${search}%`);
  }

  const projects = db.prepare(`
    SELECT p.*, u.name AS creator_name
    FROM projects p
    LEFT JOIN users u ON u.id = p.created_by
    ${where}
    ORDER BY p.id DESC
  `).all(...values);
  return res.json({ projects });
});

router.post("/", (req, res) => {
  if (!["Administrator", "Manager"].includes(req.user.role)) {
    return res.status(403).json({ message: "Only administrators and managers can create projects." });
  }
  const { name, description = "" } = req.body;
  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ message: "Project name is required." });
  }
  if (typeof description !== "string") {
    return res.status(400).json({ message: "Project description must be text." });
  }

  const createProject = db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO projects (name, description, created_by)
      VALUES (?, ?, ?)
    `).run(name.trim(), description.trim(), req.user.id);
    db.prepare(`
      INSERT INTO project_members (project_id, user_id, added_by)
      VALUES (?, ?, ?)
    `).run(result.lastInsertRowid, req.user.id, req.user.id);
    return result.lastInsertRowid;
  });

  return res.status(201).json({
    message: "Project created successfully.",
    projectId: createProject(),
  });
});

router.get("/:id/members", (req, res) => {
  const projectId = parseId(req.params.id);
  if (!projectId) return res.status(400).json({ message: "Invalid project ID." });
  if (!findProjectForRequest(req, res, projectId, false)) return;

  const members = db.prepare(`
    SELECT u.id, u.name, u.email, u.role, pm.created_at, pm.added_by
    FROM project_members pm
    JOIN users u ON u.id = pm.user_id
    WHERE pm.project_id = ?
    ORDER BY u.name COLLATE NOCASE
  `).all(projectId);
  return res.json({ members });
});

router.post("/:id/members", (req, res) => {
  const projectId = parseId(req.params.id);
  const userId = parseId(req.body.userId);
  if (!projectId || !userId) return res.status(400).json({ message: "Valid project and user IDs are required." });
  if (!findProjectForRequest(req, res, projectId, true)) return;

  const user = db.prepare("SELECT id, role FROM users WHERE id = ?").get(userId);
  if (!user) return res.status(404).json({ message: "User not found." });
  if (req.user.role === "Manager" && user.role !== "Team Member") {
    return res.status(403).json({ message: "Managers can add team members, but only administrators can assign manager or administrator roles." });
  }

  const alreadyMember = db.prepare(`
    SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?
  `).get(projectId, userId);
  if (alreadyMember) return res.status(409).json({ message: "User is already a project member." });

  db.prepare(`
    INSERT INTO project_members (project_id, user_id, added_by)
    VALUES (?, ?, ?)
  `).run(projectId, userId, req.user.id);
  return res.status(201).json({ message: "Project member added." });
});

router.delete("/:id/members/:userId", (req, res) => {
  const projectId = parseId(req.params.id);
  const userId = parseId(req.params.userId);
  if (!projectId || !userId) return res.status(400).json({ message: "Valid project and user IDs are required." });
  if (!findProjectForRequest(req, res, projectId, true)) return;
  if (req.user.role === "Manager" && userId === req.user.id) {
    return res.status(409).json({ message: "Managers cannot remove their own project access." });
  }

  const member = db.prepare(`
    SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?
  `).get(projectId, userId);
  if (!member) return res.status(404).json({ message: "Project member not found." });

  const assignedTasks = db.prepare(`
    SELECT count(*) AS count FROM tasks WHERE project_id = ? AND assigned_to = ?
  `).get(projectId, userId).count;
  if (assignedTasks) {
    return res.status(409).json({ message: "Reassign this member's tasks before removing them from the project." });
  }

  db.prepare("DELETE FROM project_members WHERE project_id = ? AND user_id = ?").run(projectId, userId);
  return res.json({ message: "Project member removed." });
});

router.get("/:id", (req, res) => {
  const projectId = parseId(req.params.id);
  if (!projectId) return res.status(400).json({ message: "Invalid project ID." });
  const project = findProjectForRequest(req, res, projectId, false);
  if (!project) return;
  return res.json({ project });
});

router.put("/:id", (req, res) => {
  const projectId = parseId(req.params.id);
  if (!projectId) return res.status(400).json({ message: "Invalid project ID." });
  const project = findProjectForRequest(req, res, projectId, true);
  if (!project) return;

  const { name, description } = req.body;
  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    return res.status(400).json({ message: "Project name cannot be empty." });
  }
  if (description !== undefined && description !== null && typeof description !== "string") {
    return res.status(400).json({ message: "Project description must be text or null." });
  }

  db.prepare(`
    UPDATE projects SET name = ?, description = ? WHERE id = ?
  `).run(name === undefined ? project.name : name.trim(),
    description === undefined ? project.description : description, projectId);
  return res.json({ message: "Project updated successfully." });
});

router.delete("/:id", (req, res) => {
  const projectId = parseId(req.params.id);
  if (!projectId) return res.status(400).json({ message: "Invalid project ID." });
  if (!findProjectForRequest(req, res, projectId, true)) return;

  const taskCount = db.prepare("SELECT count(*) AS count FROM tasks WHERE project_id = ?").get(projectId).count;
  if (taskCount) {
    return res.status(409).json({ message: "Delete or move this project's tasks before deleting the project." });
  }

  db.prepare("DELETE FROM projects WHERE id = ?").run(projectId);
  return res.json({ message: "Project deleted successfully." });
});

module.exports = router;
