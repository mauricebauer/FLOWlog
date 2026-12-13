import assert from "node:assert/strict";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import {
  loadMigrations,
  migrate,
  type Migration,
  MigrationError,
} from "../../src/infrastructure/migrations.ts";

function userVersion(db: DatabaseSync): number {
  return (db.prepare("PRAGMA user_version").get() as { user_version: number })
    .user_version;
}

function tableNames(db: DatabaseSync): string[] {
  return db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
  )
    .all()
    .map((row) => row.name as string);
}

const createProjects: Migration = {
  version: 1,
  name: "create_projects",
  sql: "CREATE TABLE projects (id TEXT PRIMARY KEY);",
};
const addProjectName: Migration = {
  version: 2,
  name: "add_project_name",
  sql: "ALTER TABLE projects ADD COLUMN name TEXT;",
};
const createTasks: Migration = {
  version: 3,
  name: "create_tasks",
  sql:
    "CREATE TABLE tasks (id TEXT PRIMARY KEY, project_id TEXT REFERENCES projects(id));",
};

Deno.test("applies pending migrations in version order and records the version", () => {
  const db = new DatabaseSync(":memory:");
  migrate(db, [createTasks, addProjectName, createProjects]);
  assert.equal(userVersion(db), 3);
  assert.deepEqual(tableNames(db), ["projects", "tasks"]);
  db.close();
});

Deno.test("migrations that are already applied are skipped", () => {
  const db = new DatabaseSync(":memory:");
  migrate(db, [createProjects]);
  migrate(db, [createProjects, addProjectName]);
  assert.equal(userVersion(db), 2);
  migrate(db, [createProjects, addProjectName]);
  assert.equal(userVersion(db), 2);
  db.close();
});

Deno.test("a failing migration leaves the database at the previous version", () => {
  const db = new DatabaseSync(":memory:");
  migrate(db, [createProjects]);
  const broken: Migration = {
    version: 2,
    name: "broken",
    sql: "CREATE TABLE audit (id TEXT);\nTHIS IS NOT SQL;",
  };
  assert.throws(() => migrate(db, [createProjects, broken]), MigrationError);
  assert.equal(userVersion(db), 1);
  assert.deepEqual(tableNames(db), ["projects"]);
  db.close();
});

Deno.test("a database newer than the latest migration is refused without changes", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA user_version = 4");
  assert.throws(
    () => migrate(db, [createProjects, addProjectName, createTasks]),
    MigrationError,
  );
  assert.equal(userVersion(db), 4);
  assert.deepEqual(tableNames(db), []);
  db.close();
});

Deno.test("the bundled migrations record version 2 and create the settings table", async () => {
  const db = new DatabaseSync(":memory:");
  migrate(
    db,
    await loadMigrations(
      fileURLToPath(
        new URL("../../src/infrastructure/migrations", import.meta.url),
      ),
    ),
  );
  assert.equal(userVersion(db), 2);
  assert.ok(tableNames(db).includes("settings"));
  db.close();
});

Deno.test("loadMigrations reads NNNN_<name>.sql files in version order and ignores other files", async () => {
  const dir = await Deno.makeTempDir();
  try {
    await Deno.writeTextFile(
      join(dir, "0002_add_project_name.sql"),
      addProjectName.sql,
    );
    await Deno.writeTextFile(
      join(dir, "0001_create_projects.sql"),
      createProjects.sql,
    );
    await Deno.writeTextFile(join(dir, "README.md"), "not a migration");
    const migrations = await loadMigrations(dir);
    assert.deepEqual(
      migrations.map((
        migration,
      ) => [migration.version, migration.name, migration.sql]),
      [
        [1, "create_projects", createProjects.sql],
        [2, "add_project_name", addProjectName.sql],
      ],
    );
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
});
