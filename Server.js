/*
====================================================
FILE: server.js
PURPOSE: Creates and starts our backend server.
====================================================
*/

// 1. Load environment variables
require("dotenv").config();

// 2. Import required modules
const express = require("express");
const authRoutes = require("./routes/auth");
const projectRoutes = require("./routes/projects");
const taskRoutes = require("./routes/tasks");
const userRoutes = require("./routes/users");
const dashboardRoutes = require("./routes/dashboard");
const authMiddleware = require("./middleware/authMiddleware");
const path = require("path");

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET must be configured before starting the server.");
}

// 3. Create Express application FIRST
const app = express();

// 4. Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, "public"), { index: false }));

app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/users", userRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.get("/api/protected", authMiddleware, (req, res) => {
  res.json({
    message: "Welcome! You have accessed a protected route.",
    user: req.user,
  });
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "login.html"));
});

app.get("/about", (req, res) => {
  res.send("This is our Team Management Application");
});

app.use("/api", (req, res) => {
  res.status(404).json({ message: "API endpoint not found." });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.code && error.code.startsWith("SQLITE_CONSTRAINT")) {
    return res.status(409).json({ message: "The requested change conflicts with existing records." });
  }
  console.error("Request failed:", error.message);
  return res.status(500).json({ message: "An unexpected server error occurred." });
});

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

module.exports = app;
