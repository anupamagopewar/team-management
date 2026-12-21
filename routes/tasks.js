const express = require("express");
const db = require("../database/db");
const authMiddleware = require("../middleware/authMiddleware");
const { canManageProject, canViewProject } = require("../middleware/authorization");

const router = express.Router();
router.use(authMiddleware);

const STATUSES = ["Open", "In Progress", "Completed"];
const PRIORITIES = ["Low", "Medium", "High"];

function parseId(value) {
  const text = String(value);
  if (!/^[1-9]\d*$/.test(text)) return null;
  const id = Number(text);
  return Number.isSafeInteger(id) ? id : null;
}

function validDueDate(value) {
  if (value === null || value === "") return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function taskById(taskId) {
  return db.prepare(`
    SELECT t.*, p.name AS project_name, u.name AS assigned_name
    FROM tasks t
    LEFT JOIN projects p ON p.id = t.project_id
    LEFT JOIN users u ON u.id = t.assigned_to
    WHERE t.id = ?
  `).get(taskId);
}

function projectForAccess(req, res, projectId, manage) {
  const project = db.prepare("SELECT id FROM projects WHERE id = ?").get(projectId);
  if (!project) {
    res.status(404).json({ message: "Project not found." });
    return false;
  }
  const allowed = manage
    ? canManageProject(req.user, projectId)
    : canViewProject(req.user, projectId);
  if (!allowed) {
    res.status(403).json({ message: "You do not have access to this project." });
    return false;
  }
  return true;
}

function canViewTask(req, res, task) {
  if (!task) {
    res.status(404).json({ message: "Task not found." });
    return false;
  }
  if (!task.project_id) {
    if (req.user.role === "Administrator") return true;
    res.status(403).json({ message: "This task is not associated with a permitted project." });
    return false;
  }
  return projectForAccess(req, res, task.project_id, false);
}

function validateAssignment(projectId, assignedTo, res) {
  if (assignedTo === null || assignedTo === undefined || assignedTo === "") return null;
  const userId = parseId(assignedTo);
  if (!userId) {
    res.status(400).json({ message: "Assigned user ID must be a positive integer or null." });
    return false;
  }
  const member = db.prepare(`
    SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?
  `).get(projectId, userId);
  if (!member) {
    res.status(400).json({ message: "Tasks can only be assigned to members of their project." });
    return false;
  }
  return userId;
}

router.get("/", (req, res) => {
  const { projectId, status, priority, assignedTo, search = "" } = req.query;
  const sortBy = req.query.sortBy || "due_date";
  const sortOrder = String(req.query.sortOrder || "asc").toLowerCase();
  if (status && !STATUSES.includes(status)) return res.status(400).json({ message: "Invalid task status." });
  if (priority && !PRIORITIES.includes(priority)) return res.status(400).json({ message: "Invalid task priority." });
  if (search && (typeof search !== "string" || search.length > 120)) {
    return res.status(400).json({ message: "Search text must be at most 120 characters." });
  }
  if (!["due_date", "priority", "created_at"].includes(sortBy)) {
    return res.status(400).json({ message: "Sort by due_date, priority, or created_at." });
  }
  if (!["asc", "desc"].includes(sortOrder)) {
    return res.status(400).json({ message: "Sort order must be asc or desc." });
  }

  const conditions = [];
  const values = [];
  if (req.user.role !== "Administrator") {
    conditions.push(`EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = t.project_id AND pm.user_id = ?
    )`);
    values.push(req.user.id);
  }
  if (projectId !== undefined) {
    const parsedProjectId = parseId(projectId);
    if (!parsedProjectId) return res.status(400).json({ message: "Invalid project ID." });
    if (!projectForAccess(req, res, parsedProjectId, false)) return;
    conditions.push("t.project_id = ?");
    values.push(parsedProjectId);
  }
  if (status) {
    conditions.push("t.status = ?");
    values.push(status);
  }
  if (priority) {
    conditions.push("t.priority = ?");
    values.push(priority);
  }
  if (assignedTo !== undefined) {
    const assignee = assignedTo === "unassigned" ? null : parseId(assignedTo);
    if (assignedTo !== "unassigned" && !assignee) {
      return res.status(400).json({ message: "Invalid assigned user ID." });
    }
    conditions.push(assignee === null ? "t.assigned_to IS NULL" : "t.assigned_to = ?");
    if (assignee !== null) values.push(assignee);
  }
  if (search) {
    conditions.push("(t.title LIKE ? OR t.description LIKE ? OR p.name LIKE ?)");
    values.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const order = sortBy === "priority"
    ? `CASE t.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END ${sortOrder}, t.id DESC`
    : sortBy === "created_at"
      ? `t.id ${sortOrder}`
      : `t.due_date IS NULL, t.due_date ${sortOrder}, t.id DESC`;
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const tasks = db.prepare(`
    SELECT t.*, p.name AS project_name, u.name AS assigned_name
    FROM tasks t
    LEFT JOIN projects p ON p.id = t.project_id
    LEFT JOIN users u ON u.id = t.assigned_to
    ${where}
    ORDER BY ${order}
  `).all(...values);
  return res.json({ tasks });
});

router.post("/", (req, res) => {
  const { title, description = "", projectId, assignedTo = null, status = "Open", priority = "Medium", dueDate = null } = req.body;
  const parsedProjectId = parseId(projectId);
  if (!parsedProjectId || typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ message: "A title and valid project ID are required." });
  }
  if (typeof description !== "string" || !STATUSES.includes(status) || !PRIORITIES.includes(priority) || !validDueDate(dueDate)) {
    return res.status(400).json({ message: "Invalid description, status, priority, or due date." });
  }
  if (!projectForAccess(req, res, parsedProjectId, true)) return;
  const assignedUserId = validateAssignment(parsedProjectId, assignedTo, res);
  if (assignedUserId === false) return;

  const result = db.prepare(`
    INSERT INTO tasks (title, description, status, priority, due_date, project_id, assigned_to)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(title.trim(), description.trim(), status, priority, dueDate || null, parsedProjectId, assignedUserId);
  return res.status(201).json({ message: "Task created successfully.", task: taskById(result.lastInsertRowid) });
});

router.get("/:id", (req, res) => {
  const taskId = parseId(req.params.id);
  if (!taskId) return res.status(400).json({ message: "Invalid task ID." });
  const task = taskById(taskId);
  if (!canViewTask(req, res, task)) return;
  return res.json({ task });
});

router.put("/:id", (req, res) => {
  const taskId = parseId(req.params.id);
  if (!taskId) return res.status(400).json({ message: "Invalid task ID." });
  const task = taskById(taskId);
  if (!canViewTask(req, res, task)) return;

  const isManager = req.user.role === "Administrator" ||
    (task.project_id && canManageProject(req.user, task.project_id));
  const isAssignedMember = req.user.role === "Team Member" && task.assigned_to === req.user.id;
  if (!isManager && !isAssignedMember) {
    return res.status(403).json({ message: "Only project managers and the assigned team member can update this task." });
  }

  if (isAssignedMember && !isManager) {
    const keys = Object.keys(req.body);
    if (keys.some((key) => key !== "status") || keys.length !== 1) {
      return res.status(403).json({ message: "Team members may only update the status of their assigned tasks." });
    }
    if (!STATUSES.includes(req.body.status)) {
      return res.status(400).json({ message: "Invalid task status." });
    }
    db.prepare("UPDATE tasks SET status = ? WHERE id = ?").run(req.body.status, taskId);
    return res.json({ message: "Task status updated.", task: taskById(taskId) });
  }

  const { title, description, projectId, assignedTo, status, priority, dueDate } = req.body;
  const nextProjectId = projectId === undefined ? task.project_id : parseId(projectId);
  if (!nextProjectId) return res.status(400).json({ message: "Invalid project ID." });
  if (nextProjectId !== task.project_id && !projectForAccess(req, res, nextProjectId, true)) return;
  if (title !== undefined && (typeof title !== "string" || !title.trim())) {
    return res.status(400).json({ message: "Task title cannot be empty." });
  }
  if (description !== undefined && typeof description !== "string") {
    return res.status(400).json({ message: "Task description must be text." });
  }
  if (status !== undefined && !STATUSES.includes(status)) return res.status(400).json({ message: "Invalid task status." });
  if (priority !== undefined && !PRIORITIES.includes(priority)) return res.status(400).json({ message: "Invalid task priority." });
  if (dueDate !== undefined && !validDueDate(dueDate)) return res.status(400).json({ message: "Due date must use YYYY-MM-DD format." });

  const nextAssignee = assignedTo === undefined
    ? (task.project_id === nextProjectId ? task.assigned_to : null)
    : validateAssignment(nextProjectId, assignedTo, res);
  if (nextAssignee === false) return;
  db.prepare(`
    UPDATE tasks
    SET title = ?, description = ?, project_id = ?, assigned_to = ?,
        status = ?, priority = ?, due_date = ?
    WHERE id = ?
  `).run(
    title === undefined ? task.title : title.trim(),
    description === undefined ? task.description : description,
    nextProjectId,
    nextAssignee,
    status === undefined ? task.status : status,
    priority === undefined ? task.priority : priority,
    dueDate === undefined ? task.due_date : dueDate || null,
    taskId
  );
  return res.json({ message: "Task updated successfully.", task: taskById(taskId) });
});

router.delete("/:id", (req, res) => {
  const taskId = parseId(req.params.id);
  if (!taskId) return res.status(400).json({ message: "Invalid task ID." });
  const task = taskById(taskId);
  if (!canViewTask(req, res, task)) return;
  if (
    req.user.role !== "Administrator" &&
    (!task.project_id || !canManageProject(req.user, task.project_id))
  ) {
    return res.status(403).json({ message: "Only administrators and project managers can delete tasks." });
  }
  db.prepare("DELETE FROM tasks WHERE id = ?").run(taskId);
  return res.json({ message: "Task deleted successfully." });
});

module.exports = router;
