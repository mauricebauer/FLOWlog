import { ProjectUseCases } from "./application/project_use_cases.ts";
import { SettingsUseCases } from "./application/settings_use_cases.ts";
import { TaskUseCases } from "./application/task_use_cases.ts";
import type { Clock } from "./application/ports.ts";
import { TodayQuery } from "./application/today_query.ts";
import { calendarDateOf } from "./domain/calendar_date.ts";
import { MigrationError } from "./infrastructure/migrations.ts";
import { openAppDatabase } from "./infrastructure/app_database.ts";
import {
  SqliteOccurrenceRepository,
  SqliteProjectRepository,
  SqliteSettingsRepository,
  SqliteTaskRepository,
  SqliteTransactions,
} from "./infrastructure/sqlite_repositories.ts";
import { RundllTicketOpener } from "./infrastructure/ticket_opener.ts";
import { createApi } from "./presentation/api.ts";
import { createStaticHandler } from "./presentation/static.ts";

const appData = Deno.env.get("APPDATA");
if (!appData) {
  throw new Error(
    "APPDATA is not set, so FLOWlog cannot locate its database folder",
  );
}

const db = await openAppDatabase(appData).catch((error: unknown) => {
  if (error instanceof MigrationError) {
    console.error(error.message);
    // Deno Desktop shows alert() as a native dialog; plain deno run does not provide it.
    globalThis.alert?.(error.message);
    Deno.exit(1);
  }
  throw error;
});
const projects = new SqliteProjectRepository(db);
const tasks = new SqliteTaskRepository(db);
const occurrences = new SqliteOccurrenceRepository(db);
const transactions = new SqliteTransactions(db);
const clock: Clock = {
  today: () => calendarDateOf(new Date()),
  now: () => new Date(),
};

const handleApi = createApi({
  projects: new ProjectUseCases({ projects, tasks, occurrences, transactions }),
  tasks: new TaskUseCases({
    projects,
    tasks,
    occurrences,
    transactions,
    clock,
  }),
  today: new TodayQuery({ projects, tasks, occurrences, clock }),
  settings: new SettingsUseCases({
    settings: new SqliteSettingsRepository(db),
    transactions,
  }),
  tickets: new RundllTicketOpener(),
});
const handleWeb = createStaticHandler(new URL("../dist/web/", import.meta.url));

Deno.serve((request) => {
  const { pathname } = new URL(request.url);
  return pathname.startsWith("/api/")
    ? handleApi(request)
    : handleWeb(pathname);
});
