const express = require("express");
const db = require("../database/db");
const authMiddleware = require("../middleware/authMiddleware");
const { canManageProject } = require("../middleware/authorization");

const router = express.Router();
router.use(authMiddleware);

const ROLES = ["Administrator", "Manager", "Team Member"];

function parseId(value) {
  const text = String(value);
  if (!/^[1-9]\d*$/.test(text)) return null;
  const id = Number(text);
  return Number.isSafeInteger(id) ? id : null;
}

router.get("/", (req, res) => {
  const projectId = req.query.projectId;
  if (projectId !== undefined) {
    const id = parseId(projectId);
    if (!id) return res.status(400).json({ message: "Invalid project ID." });
    const project = db.prepare("SELECT id FROM projects WHERE id = ?").get(id);
    if (!project) return res.status(404).json({ message: "Project not found." });
    if (!canManageProject(req.user, id)) {
      return res.status(403).json({ message: "Only administrators and assigned managers can manage project members." });
    }
  } else if (req.user.role !== "Administrator") {
    return res.status(403).json({ message: "Only administrators can list all users." });
  }

  const users = db.prepare(`
    SELECT id, name, email, role
    FROM users
    WHERE (? = 0 OR role != 'Administrator')
    ORDER BY name COLLATE NOCASE
  `).all(req.user.role === "Manager" ? 1 : 0);
  return res.json({ users });
});

router.put("/:id/role", (req, res) => {
  if (req.user.role !== "Administrator") {
    return res.status(403).json({ message: "Only administrators can change user roles." });
  }
  const userId = parseId(req.params.id);
  const { role } = req.body;
  if (!userId) return res.status(400).json({ message: "Invalid user ID." });
  if (!ROLES.includes(role)) return res.status(400).json({ message: "Invalid user role." });

  const user = db.prepare("SELECT id, role FROM users WHERE id = ?").get(userId);
  if (!user) return res.status(404).json({ message: "User not found." });
  if (user.role === "Administrator" && role !== "Administrator") {
    const administrators = db.prepare(`
      SELECT count(*) AS count FROM users WHERE role = 'Administrator'
    `).get().count;
    if (administrators <= 1) {
      return res.status(409).json({ message: "The last administrator cannot be demoted." });
    }
  }

  db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, userId);
  return res.json({ message: "User role updated.", user: { id: userId, role } });
});

module.exports = router;
