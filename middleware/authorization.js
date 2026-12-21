const db = require("../database/db");

function canViewProject(user, projectId) {
  if (user.role === "Administrator") {
    return true;
  }

  return Boolean(
    db
      .prepare("SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?")
      .get(projectId, user.id)
  );
}

function canManageProject(user, projectId) {
  return user.role === "Administrator" ||
    (user.role === "Manager" && canViewProject(user, projectId));
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission to perform this action." });
    }
    return next();
  };
}

module.exports = { canViewProject, canManageProject, requireRole };
