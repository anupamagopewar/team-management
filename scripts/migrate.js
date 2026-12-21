const path = require("path");

function runMigration() {
  const expectedPath = path.resolve(__dirname, "..", "database", "team-management.db");
  const configuredPath = process.env.DB_PATH
    ? path.resolve(process.env.DB_PATH)
    : expectedPath;
  if (configuredPath !== expectedPath) {
    throw new Error("Refusing to migrate: DB_PATH must point to the project's database/team-management.db.");
  }

  const db = require("../database/db");
  const migrate = require("../database/migrate");
  try {
    const changed = migrate(db);
    return changed;
  } finally {
    db.close();
  }
}

if (require.main === module) {
  try {
    const changed = runMigration();
    console.log(changed ? "Database migration completed." : "Database is already up to date.");
  } catch (error) {
    console.error(`Database migration failed: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = runMigration;
