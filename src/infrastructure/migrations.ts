import type { DatabaseSync } from "node:sqlite";
import { join } from "node:path";

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export class MigrationError extends Error {}

const MIGRATION_FILE_PATTERN = /^(\d{4})_([a-z0-9_]+)\.sql$/;

export function migrate(
  db: DatabaseSync,
  migrations: readonly Migration[],
): number {
  const ordered = [...migrations].sort((a, b) => a.version - b.version);
  const latest = ordered.at(-1)?.version ?? 0;
  let current = currentVersion(db);
  if (current > latest) {
    throw new MigrationError(
      `This database was created by a newer version of FLOWlog (schema version ${current}; this version supports up to ${latest}). Update FLOWlog to open it.`,
    );
  }
  for (const migration of ordered) {
    if (migration.version <= current) {
      continue;
    }
    applyMigration(db, migration);
    current = migration.version;
  }
  return current;
}

export async function loadMigrations(dir: string): Promise<Migration[]> {
  const migrations: Migration[] = [];
  for await (const entry of Deno.readDir(dir)) {
    const match = entry.isFile ? MIGRATION_FILE_PATTERN.exec(entry.name) : null;
    if (!match) {
      continue;
    }
    migrations.push({
      version: Number(match[1]),
      name: match[2],
      sql: await Deno.readTextFile(join(dir, entry.name)),
    });
  }
  return migrations.sort((a, b) => a.version - b.version);
}

function currentVersion(db: DatabaseSync): number {
  return (db.prepare("PRAGMA user_version").get() as { user_version: number })
    .user_version;
}

function applyMigration(db: DatabaseSync, migration: Migration): void {
  db.exec("BEGIN");
  try {
    db.exec(migration.sql);
    db.exec(`PRAGMA user_version = ${migration.version}`);
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) {
      db.exec("ROLLBACK");
    }
    const label = `${
      String(migration.version).padStart(4, "0")
    }_${migration.name}`;
    const reason = error instanceof Error ? error.message : String(error);
    throw new MigrationError(`Migration ${label} failed: ${reason}`);
  }
}
