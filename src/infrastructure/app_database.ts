import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { openDatabase } from "./database.ts";
import { loadMigrations, migrate } from "./migrations.ts";

const MIGRATIONS_DIR = fileURLToPath(new URL("./migrations", import.meta.url));

export async function openAppDatabase(
  appDataDir: string,
): Promise<DatabaseSync> {
  const folder = join(appDataDir, "FLOWlog");
  await Deno.mkdir(folder, { recursive: true });
  const db = openDatabase(join(folder, "flowlog.db"));
  try {
    migrate(db, await loadMigrations(MIGRATIONS_DIR));
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}
