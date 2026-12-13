import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import type { DatabaseSync } from "node:sqlite";
import { parseCalendarDate } from "../../src/domain/calendar_date.ts";
import { Project } from "../../src/domain/project.ts";
import { Task } from "../../src/domain/task.ts";
import { ProjectUseCases } from "../../src/application/project_use_cases.ts";
import { TodayQuery } from "../../src/application/today_query.ts";
import {
  SqliteOccurrenceRepository,
  SqliteProjectRepository,
  SqliteSettingsRepository,
  SqliteTaskRepository,
  SqliteTransactions,
} from "../../src/infrastructure/sqlite_repositories.ts";
import { openDatabase } from "../../src/infrastructure/database.ts";
import {
  loadMigrations,
  migrate,
} from "../../src/infrastructure/migrations.ts";
import { FixedClock } from "../support/in_memory.ts";

const MIGRATIONS_DIR = fileURLToPath(
  new URL("../../src/infrastructure/migrations", import.meta.url),
);

async function openMigratedDatabase(): Promise<DatabaseSync> {
  const db = openDatabase(":memory:");
  migrate(db, await loadMigrations(MIGRATIONS_DIR));
  return db;
}

function repositories(db: DatabaseSync) {
  return {
    projects: new SqliteProjectRepository(db),
    tasks: new SqliteTaskRepository(db),
    occurrences: new SqliteOccurrenceRepository(db),
    transactions: new SqliteTransactions(db),
    settings: new SqliteSettingsRepository(db),
  };
}

Deno.test("settings are set, read, overwritten, and cleared", async () => {
  const db = await openMigratedDatabase();
  const { settings } = repositories(db);
  assert.equal(settings.get("theme"), null);
  settings.set("theme", "dark");
  assert.equal(settings.get("theme"), "dark");
  settings.set("theme", "light");
  assert.equal(settings.get("theme"), "light");
  settings.delete("theme");
  assert.equal(settings.get("theme"), null);
  db.close();
});

Deno.test("project CRUD persists changes and lists by status", async () => {
  const db = await openMigratedDatabase();
  const { projects } = repositories(db);
  const portal = Project.create({
    name: "Customer Portal",
    jiraKey: "CRA",
    description: "Web work",
  });
  projects.save(portal);

  const stored = projects.findById(portal.id);
  assert.equal(stored?.name, "Customer Portal");
  assert.equal(stored?.jiraKey, "CRA");
  assert.equal(stored?.description, "Web work");

  portal.rename("Customer Portal v2");
  portal.changeJiraKey(null);
  portal.archive();
  projects.save(portal);
  assert.equal(projects.findById(portal.id)?.name, "Customer Portal v2");
  assert.equal(projects.findById(portal.id)?.jiraKey, null);
  assert.deepEqual(projects.findAll("archived").map((project) => project.id), [
    portal.id,
  ]);
  assert.deepEqual(projects.findAll("active"), []);

  projects.delete(portal.id);
  assert.equal(projects.findById(portal.id), null);
  db.close();
});

Deno.test("the database rejects a second project whose name matches case-insensitively", async () => {
  const db = await openMigratedDatabase();
  const { projects } = repositories(db);
  projects.save(Project.create({ name: "Customer Portal" }));
  const duplicate = Project.create({ name: " customer portal " });
  assert.equal(
    projects.findByNameKey("customer portal")?.name,
    "Customer Portal",
  );
  assert.throws(() => projects.save(duplicate), /UNIQUE constraint failed/);
  db.close();
});

Deno.test("deleting a project through the use cases removes its tasks and occurrences", async () => {
  const db = await openMigratedDatabase();
  const repos = repositories(db);
  const useCases = new ProjectUseCases({
    ...repos,
    tasks: repos.tasks,
    occurrences: repos.occurrences,
  });
  const portal = useCases.create({ name: "Customer Portal" });
  const task = Task.create({
    title: "Write API spec",
    projectId: portal.id,
    date: parseCalendarDate("2026-12-14"),
  });
  repos.tasks.save(task.task);
  repos.occurrences.add(task.occurrence);
  repos.occurrences.add({
    taskId: task.task.id,
    date: parseCalendarDate("2026-12-15"),
  });

  useCases.delete(portal.id);

  assert.equal(repos.projects.findById(portal.id), null);
  assert.equal(repos.tasks.findById(task.task.id), null);
  assert.deepEqual(repos.occurrences.listForTask(task.task.id), []);
  db.close();
});

Deno.test("task completion persists with and without a project and reopen clears it", async () => {
  const db = await openMigratedDatabase();
  const { projects, tasks } = repositories(db);
  const portal = Project.create({ name: "Customer Portal" });
  projects.save(portal);
  const withProject = Task.create({
    title: "Write API spec",
    projectId: portal.id,
    date: parseCalendarDate("2026-12-14"),
  }).task;
  const withoutProject = Task.create({
    title: "Call supplier",
    date: parseCalendarDate("2026-12-14"),
  }).task;
  tasks.save(withProject);
  tasks.save(withoutProject);

  const completedAt = new Date(2026, 11, 14, 10, 15, 30, 250);
  withProject.complete(completedAt);
  tasks.save(withProject);
  withoutProject.complete(completedAt);
  tasks.save(withoutProject);

  assert.equal(tasks.findById(withProject.id)?.projectId, portal.id);
  assert.equal(
    tasks.findById(withProject.id)?.completedAt?.getTime(),
    completedAt.getTime(),
  );
  assert.equal(tasks.findById(withoutProject.id)?.projectId, null);
  assert.equal(tasks.findById(withoutProject.id)?.status, "done");

  withProject.reopen();
  tasks.save(withProject);
  assert.equal(tasks.findById(withProject.id)?.status, "open");
  assert.equal(tasks.findById(withProject.id)?.completedAt, null);
  db.close();
});

Deno.test("an occurrence is stored at most once per task and date", async () => {
  const db = await openMigratedDatabase();
  const { tasks, occurrences } = repositories(db);
  const task = Task.create({
    title: "Write API spec",
    date: parseCalendarDate("2026-12-14"),
  });
  tasks.save(task.task);
  occurrences.add(task.occurrence);
  occurrences.add(task.occurrence);
  occurrences.add({
    taskId: task.task.id,
    date: parseCalendarDate("2026-12-15"),
  });
  assert.deepEqual(occurrences.listForTask(task.task.id), [
    "2026-12-14",
    "2026-12-15",
  ]);
  db.close();
});

Deno.test("the Today query reads planned and completed tasks from SQLite", async () => {
  const db = await openMigratedDatabase();
  const repos = repositories(db);
  const today = parseCalendarDate("2026-12-14");
  const portal = Project.create({ name: "Customer Portal" });
  portal.archive();
  repos.projects.save(portal);
  const planned = Task.create({
    title: "Write API spec",
    projectId: portal.id,
    date: today,
  });
  const done = Task.create({
    title: "Call supplier",
    date: parseCalendarDate("2026-12-13"),
  });
  done.task.complete(new Date(2026, 11, 14, 8, 0));
  repos.tasks.save(planned.task);
  repos.occurrences.add(planned.occurrence);
  repos.tasks.save(done.task);
  repos.occurrences.add(done.occurrence);

  const query = new TodayQuery({
    projects: repos.projects,
    tasks: repos.tasks,
    occurrences: repos.occurrences,
    clock: new FixedClock(today, new Date(2026, 11, 14, 12, 0)),
  });
  const view = query.get(today);

  assert.deepEqual(view.planned.map((task) => task.title), ["Write API spec"]);
  assert.equal(view.planned[0].projectStatus, "archived");
  assert.deepEqual(view.completed.map((task) => task.title), ["Call supplier"]);
  db.close();
});

Deno.test("foreign keys reject a task that points to a missing project", async () => {
  const db = await openMigratedDatabase();
  const { tasks } = repositories(db);
  const orphan = Task.create({
    title: "Orphan",
    projectId: "missing",
    date: parseCalendarDate("2026-12-14"),
  }).task;
  assert.throws(() => tasks.save(orphan), /FOREIGN KEY constraint failed/);
  db.close();
});
