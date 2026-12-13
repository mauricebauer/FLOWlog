import { ProjectUseCases } from "./application/project_use_cases.ts";
import { TaskUseCases } from "./application/task_use_cases.ts";
import type { Clock } from "./application/ports.ts";
import { TodayQuery } from "./application/today_query.ts";
import { calendarDateOf } from "./domain/calendar_date.ts";
import { openAppDatabase } from "./infrastructure/app_database.ts";
import {
  SqliteOccurrenceRepository,
  SqliteProjectRepository,
  SqliteTaskRepository,
  SqliteTransactions,
} from "./infrastructure/sqlite_repositories.ts";
import { createApi } from "./presentation/api.ts";
import { createStaticHandler } from "./presentation/static.ts";

const appData = Deno.env.get("APPDATA");
if (!appData) {
  throw new Error(
    "APPDATA is not set, so FLOWlog cannot locate its database folder",
  );
}

const db = await openAppDatabase(appData);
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
});
const handleWeb = createStaticHandler(new URL("../dist/web/", import.meta.url));

Deno.serve((request) => {
  const { pathname } = new URL(request.url);
  return pathname.startsWith("/api/")
    ? handleApi(request)
    : handleWeb(pathname);
});
