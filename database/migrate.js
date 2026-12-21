const CURRENT_VERSION = 2;

const CORE_COLUMNS = {
  users: [
    ["id", "INTEGER", 0, null, 1],
    ["name", "TEXT", 1, null, 0],
    ["email", "TEXT", 1, null, 0],
    ["password", "TEXT", 1, null, 0],
    ["role", "TEXT", 1, "'Team Member'", 0],
  ],
  projects: [
    ["id", "INTEGER", 0, null, 1],
    ["name", "TEXT", 1, null, 0],
    ["description", "TEXT", 0, null, 0],
    ["created_by", "INTEGER", 0, null, 0],
  ],
  tasks: [
    ["id", "INTEGER", 0, null, 1],
    ["title", "TEXT", 1, null, 0],
    ["description", "TEXT", 0, null, 0],
    ["status", "TEXT", 0, "'Open'", 0],
    ["priority", "TEXT", 0, "'Medium'", 0],
    ["due_date", "TEXT", 0, null, 0],
    ["project_id", "INTEGER", 0, null, 0],
    ["assigned_to", "INTEGER", 0, null, 0],
  ],
};

const CORE_FOREIGN_KEYS = {
  users: [],
  projects: [
    ["created_by", "users", "id", "NO ACTION", "NO ACTION"],
  ],
  tasks: [
    ["project_id", "projects", "id", "NO ACTION", "NO ACTION"],
    ["assigned_to", "users", "id", "NO ACTION", "NO ACTION"],
  ],
};

const MEMBER_V1_COLUMNS = [
  ["project_id", "INTEGER", 1, null, 1],
  ["user_id", "INTEGER", 1, null, 2],
  ["added_by", "INTEGER", 0, null, 0],
  ["created_at", "TEXT", 1, "CURRENT_TIMESTAMP", 0],
];

const MEMBER_V2_COLUMNS = [
  ...MEMBER_V1_COLUMNS,
  ["project_role", "TEXT", 1, "'Team Member'", 0],
];

const MEMBER_FOREIGN_KEYS = [
  ["project_id", "projects", "id", "NO ACTION", "CASCADE"],
  ["user_id", "users", "id", "NO ACTION", "CASCADE"],
  ["added_by", "users", "id", "NO ACTION", "NO ACTION"],
];

function assertColumns(db, tableName, expectedColumns) {
  const actual = db.prepare(`PRAGMA table_info("${tableName}")`).all();
  if (actual.length !== expectedColumns.length) {
    throw new Error(`Unexpected columns in ${tableName}; refusing to migrate.`);
  }

  for (let index = 0; index < expectedColumns.length; index += 1) {
    const [name, type, notnull, defaultValue, primaryKey] = expectedColumns[index];
    const column = actual[index];
    if (
      column.name !== name ||
      column.type.toUpperCase() !== type ||
      column.notnull !== notnull ||
      column.dflt_value !== defaultValue ||
      column.pk !== primaryKey
    ) {
      throw new Error(`Unexpected definition for ${tableName}.${name}; refusing to migrate.`);
    }
  }
}

function assertForeignKeys(db, tableName, expectedKeys) {
  const actual = db.prepare(`PRAGMA foreign_key_list("${tableName}")`).all();
  const normalize = (key) => [
    key.from,
    key.table,
    key.to,
    key.on_update.toUpperCase(),
    key.on_delete.toUpperCase(),
  ].join("|");
  const actualKeys = actual.map(normalize).sort();
  const expected = expectedKeys.map(([from, table, to, onUpdate, onDelete]) =>
    [from, table, to, onUpdate, onDelete].join("|")
  ).sort();

  if (
    actualKeys.length !== expected.length ||
    actualKeys.some((key, index) => key !== expected[index])
  ) {
    throw new Error(`Unexpected foreign keys in ${tableName}; refusing to migrate.`);
  }
}

function assertCoreSchema(db) {
  for (const [tableName, columns] of Object.entries(CORE_COLUMNS)) {
    const exists = db.prepare(
      "SELECT 1 FROM sqlite_master WHERE type = ? AND name = ?"
    ).get("table", tableName);
    if (!exists) {
      throw new Error(`Required table ${tableName} is missing; refusing to migrate.`);
    }
    assertColumns(db, tableName, columns);
    assertForeignKeys(db, tableName, CORE_FOREIGN_KEYS[tableName]);
  }

  if (db.pragma("foreign_key_check").length) {
    throw new Error("Existing foreign-key violations were found; refusing to migrate.");
  }
}

function assertMemberForeignKeys(db) {
  assertForeignKeys(db, "project_members", MEMBER_FOREIGN_KEYS);
}

function assertMemberV1Schema(db) {
  assertColumns(db, "project_members", MEMBER_V1_COLUMNS);
  assertMemberForeignKeys(db);
}

function assertMemberV2Schema(db) {
  assertColumns(db, "project_members", MEMBER_V2_COLUMNS);
  assertMemberForeignKeys(db);

  const definition = db.prepare(
    "SELECT sql FROM sqlite_master WHERE type = ? AND name = ?"
  ).get("table", "project_members");
  const normalizedSql = definition.sql.replace(/\s+/g, " ").toLowerCase();
  if (!normalizedSql.includes("check (project_role in ('manager', 'team member'))")) {
    throw new Error("project_members is missing the project_role constraint.");
  }
}

function tableExists(db, name) {
  return Boolean(db.prepare(
    "SELECT 1 FROM sqlite_master WHERE type = ? AND name = ?"
  ).get("table", name));
}

function createMembershipV1(db) {
  db.exec(`
    CREATE TABLE project_members (
      project_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      added_by INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (project_id, user_id),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (added_by) REFERENCES users(id)
    );
  `);
  assertMemberV1Schema(db);
  db.prepare(`
    INSERT INTO project_members (project_id, user_id)
    SELECT id, created_by
    FROM projects
    WHERE created_by IS NOT NULL
  `).run();
}

function upgradeMembershipToV2(db) {
  assertMemberV1Schema(db);
  db.exec(`
    ALTER TABLE project_members
    ADD COLUMN project_role TEXT NOT NULL DEFAULT 'Team Member'
    CHECK (project_role IN ('Manager', 'Team Member'));
  `);

  db.prepare(`
    UPDATE project_members
    SET project_role = 'Manager'
    WHERE EXISTS (
      SELECT 1
      FROM projects p
      JOIN users u ON u.id = project_members.user_id
      WHERE p.id = project_members.project_id
        AND (p.created_by = project_members.user_id OR u.role = 'Manager')
    )
  `).run();

  assertMemberV2Schema(db);
}

function migrate(db) {
  if (!db.pragma("foreign_keys", { simple: true })) {
    throw new Error("SQLite foreign-key enforcement must be enabled before migration.");
  }

  assertCoreSchema(db);
  const version = db.pragma("user_version", { simple: true });
  if (version > CURRENT_VERSION) {
    throw new Error(`Database version ${version} is newer than this application supports.`);
  }
  if (version !== 0 && version !== 1 && version !== CURRENT_VERSION) {
    throw new Error(`Unsupported database version ${version}.`);
  }

  const membershipExists = tableExists(db, "project_members");
  if (version === 0 && membershipExists) {
    throw new Error("Unexpected project_members table found without a migration version.");
  }
  if (version > 0 && !membershipExists) {
    throw new Error("Database version indicates project membership exists, but its table is missing.");
  }
  if (version === 1) assertMemberV1Schema(db);
  if (version === CURRENT_VERSION) {
    assertMemberV2Schema(db);
    return false;
  }

  db.transaction(() => {
    if (version === 0) createMembershipV1(db);
    upgradeMembershipToV2(db);

    if (db.pragma("foreign_key_check").length) {
      throw new Error("Foreign-key validation failed during migration.");
    }
    db.pragma(`user_version = ${CURRENT_VERSION}`);
  })();

  return true;
}

module.exports = migrate;
