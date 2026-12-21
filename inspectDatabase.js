
const Database = require("better-sqlite3");

const db = new Database("./database/team-management.db", {
    readonly: true,
    fileMustExist: true
});

const tables = db.prepare(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
    AND name NOT LIKE 'sqlite_%'
    ORDER BY name
`).all();

console.log("\nEXISTING TABLES:");
console.log(tables.map(table => table.name));

for (const table of tables) {
    console.log("\n------------------------------");
    console.log("TABLE:", table.name);

    console.log("COLUMNS:");
    console.log(
        db.prepare(`PRAGMA table_info("${table.name}")`).all()
    );

    console.log("FOREIGN KEYS:");
    console.log(
        db.prepare(`PRAGMA foreign_key_list("${table.name}")`).all()
    );
}

db.close();

console.log("\nDatabase inspection completed.");
