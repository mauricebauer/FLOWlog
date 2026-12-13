import assert from "node:assert/strict";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { openAppDatabase } from "../../src/infrastructure/app_database.ts";

function userVersion(db: DatabaseSync): number {
  return (db.prepare("PRAGMA user_version").get() as { user_version: number })
    .user_version;
}

Deno.test("first launch creates the FLOWlog folder and a database at the current schema version", async () => {
  const appData = await Deno.makeTempDir();
  try {
    const db = await openAppDatabase(appData);
    assert.equal(userVersion(db), 2);
    const tables = db.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table'",
    ).all();
    assert.ok(tables.some((table) => table.name === "projects"));
    db.close();
    const file = await Deno.stat(join(appData, "FLOWlog", "flowlog.db"));
    assert.ok(file.isFile);
  } finally {
    await Deno.remove(appData, { recursive: true });
  }
});

Deno.test("an existing database is opened with its data intact", async () => {
  const appData = await Deno.makeTempDir();
  try {
    const first = await openAppDatabase(appData);
    first.exec(
      "INSERT INTO projects (id, name, name_key, status) VALUES ('p1', 'Portal', 'portal', 'active')",
    );
    first.close();

    const second = await openAppDatabase(appData);
    const count = second.prepare("SELECT COUNT(*) AS count FROM projects")
      .get() as { count: number };
    assert.equal(count.count, 1);
    second.close();
  } finally {
    await Deno.remove(appData, { recursive: true });
  }
});

Deno.test("foreign key enforcement is on for the app database", async () => {
  const appData = await Deno.makeTempDir();
  try {
    const db = await openAppDatabase(appData);
    const pragma = db.prepare("PRAGMA foreign_keys").get() as {
      foreign_keys: number;
    };
    assert.equal(pragma.foreign_keys, 1);
    db.close();
  } finally {
    await Deno.remove(appData, { recursive: true });
  }
});
