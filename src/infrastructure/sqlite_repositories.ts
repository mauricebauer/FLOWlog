import type { DatabaseSync } from "node:sqlite";
import type { CalendarDate } from "../domain/calendar_date.ts";
import { parseCalendarDate } from "../domain/calendar_date.ts";
import {
  type Project,
  Project as ProjectEntity,
  projectNameKey,
  type ProjectStatus,
} from "../domain/project.ts";
import { parseJiraKey } from "../domain/jira.ts";
import { parseJiraTicket } from "../domain/jira.ts";
import { parseOptional } from "../domain/validation.ts";
import { Task, type TaskOccurrence, type TaskStatus } from "../domain/task.ts";
import type {
  OccurrenceRepository,
  ProjectRepository,
  SettingsRepository,
  TaskRepository,
  Transactions,
} from "../application/ports.ts";

interface ProjectRow {
  id: string;
  name: string;
  description: string | null;
  jira_key: string | null;
  status: string;
}

interface TaskRow {
  id: string;
  title: string;
  description: string | null;
  project_id: string | null;
  jira_ticket: string | null;
  status: string;
  completed_at: string | null;
}

export class SqliteProjectRepository implements ProjectRepository {
  readonly #findById;
  readonly #findAll;
  readonly #findByStatus;
  readonly #findByNameKey;
  readonly #upsert;
  readonly #delete;

  constructor(db: DatabaseSync) {
    this.#findById = db.prepare("SELECT * FROM projects WHERE id = ?");
    this.#findAll = db.prepare("SELECT * FROM projects ORDER BY name_key");
    this.#findByStatus = db.prepare(
      "SELECT * FROM projects WHERE status = ? ORDER BY name_key",
    );
    this.#findByNameKey = db.prepare(
      "SELECT * FROM projects WHERE name_key = ?",
    );
    this.#upsert = db.prepare(`
      INSERT INTO projects (id, name, name_key, description, jira_key, status)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (id) DO UPDATE SET
        name = excluded.name,
        name_key = excluded.name_key,
        description = excluded.description,
        jira_key = excluded.jira_key,
        status = excluded.status
    `);
    this.#delete = db.prepare("DELETE FROM projects WHERE id = ?");
  }

  findById(id: string): Project | null {
    const row = this.#findById.get(id) as ProjectRow | undefined;
    return row ? toProject(row) : null;
  }

  findAll(status?: ProjectStatus): Project[] {
    const rows = status === undefined
      ? this.#findAll.all()
      : this.#findByStatus.all(status);
    return (rows as unknown as ProjectRow[]).map(toProject);
  }

  findByNameKey(nameKey: string): Project | null {
    const row = this.#findByNameKey.get(nameKey) as ProjectRow | undefined;
    return row ? toProject(row) : null;
  }

  save(project: Project): void {
    const state = project.toState();
    this.#upsert.run(
      state.id,
      state.name,
      projectNameKey(state.name),
      state.description,
      state.jiraKey,
      state.status,
    );
  }

  delete(id: string): void {
    this.#delete.run(id);
  }
}

export class SqliteTaskRepository implements TaskRepository {
  readonly #db: DatabaseSync;
  readonly #findById;
  readonly #findByProject;
  readonly #findCompletedBetween;
  readonly #upsert;
  readonly #delete;

  constructor(db: DatabaseSync) {
    this.#db = db;
    this.#findById = db.prepare("SELECT * FROM tasks WHERE id = ?");
    this.#findByProject = db.prepare(
      "SELECT * FROM tasks WHERE project_id = ? ORDER BY title",
    );
    this.#findCompletedBetween = db.prepare(
      "SELECT * FROM tasks WHERE status = 'done' AND completed_at >= ? AND completed_at < ? ORDER BY completed_at",
    );
    this.#upsert = db.prepare(`
      INSERT INTO tasks (id, title, description, project_id, jira_ticket, status, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (id) DO UPDATE SET
        title = excluded.title,
        description = excluded.description,
        project_id = excluded.project_id,
        jira_ticket = excluded.jira_ticket,
        status = excluded.status,
        completed_at = excluded.completed_at
    `);
    this.#delete = db.prepare("DELETE FROM tasks WHERE id = ?");
  }

  findById(id: string): Task | null {
    const row = this.#findById.get(id) as TaskRow | undefined;
    return row ? toTask(row) : null;
  }

  findByIds(ids: readonly string[]): Task[] {
    if (ids.length === 0) {
      return [];
    }
    const placeholders = ids.map(() => "?").join(", ");
    const rows = this.#db
      .prepare(
        `SELECT * FROM tasks WHERE id IN (${placeholders}) ORDER BY title`,
      )
      .all(...ids);
    return (rows as unknown as TaskRow[]).map(toTask);
  }

  findByProject(projectId: string): Task[] {
    const rows = this.#findByProject.all(projectId);
    return (rows as unknown as TaskRow[]).map(toTask);
  }

  findCompletedBetween(from: Date, to: Date): Task[] {
    const rows = this.#findCompletedBetween.all(
      from.toISOString(),
      to.toISOString(),
    );
    return (rows as unknown as TaskRow[]).map(toTask);
  }

  save(task: Task): void {
    const state = task.toState();
    this.#upsert.run(
      state.id,
      state.title,
      state.description,
      state.projectId,
      state.jiraTicket,
      state.status,
      state.completedAt?.toISOString() ?? null,
    );
  }

  delete(id: string): void {
    this.#delete.run(id);
  }
}

export class SqliteOccurrenceRepository implements OccurrenceRepository {
  readonly #add;
  readonly #remove;
  readonly #listForTask;
  readonly #taskIdsOn;
  readonly #deleteForTask;

  constructor(db: DatabaseSync) {
    this.#add = db.prepare(
      "INSERT OR IGNORE INTO task_occurrences (task_id, date) VALUES (?, ?)",
    );
    this.#remove = db.prepare(
      "DELETE FROM task_occurrences WHERE task_id = ? AND date = ?",
    );
    this.#listForTask = db.prepare(
      "SELECT date FROM task_occurrences WHERE task_id = ? ORDER BY date",
    );
    this.#taskIdsOn = db.prepare(
      "SELECT task_id FROM task_occurrences WHERE date = ?",
    );
    this.#deleteForTask = db.prepare(
      "DELETE FROM task_occurrences WHERE task_id = ?",
    );
  }

  add(occurrence: TaskOccurrence): void {
    this.#add.run(occurrence.taskId, occurrence.date);
  }

  remove(taskId: string, date: CalendarDate): void {
    this.#remove.run(taskId, date);
  }

  listForTask(taskId: string): CalendarDate[] {
    const rows = this.#listForTask.all(taskId) as { date: string }[];
    return rows.map((row) => parseCalendarDate(row.date));
  }

  taskIdsOn(date: CalendarDate): string[] {
    const rows = this.#taskIdsOn.all(date) as { task_id: string }[];
    return rows.map((row) => row.task_id);
  }

  deleteForTask(taskId: string): void {
    this.#deleteForTask.run(taskId);
  }
}

export class SqliteTransactions implements Transactions {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  run<T>(work: () => T): T {
    this.#db.exec("BEGIN");
    try {
      const result = work();
      this.#db.exec("COMMIT");
      return result;
    } catch (error) {
      if (this.#db.isTransaction) {
        this.#db.exec("ROLLBACK");
      }
      throw error;
    }
  }
}

export class SqliteSettingsRepository implements SettingsRepository {
  readonly #get;
  readonly #set;
  readonly #delete;

  constructor(db: DatabaseSync) {
    this.#get = db.prepare("SELECT value FROM settings WHERE key = ?");
    this.#set = db.prepare(`
      INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT (key) DO UPDATE SET value = excluded.value
    `);
    this.#delete = db.prepare("DELETE FROM settings WHERE key = ?");
  }

  get(key: string): string | null {
    const row = this.#get.get(key) as { value: string } | undefined;
    return row?.value ?? null;
  }

  set(key: string, value: string): void {
    this.#set.run(key, value);
  }

  delete(key: string): void {
    this.#delete.run(key);
  }
}

function toProject(row: ProjectRow): Project {
  return ProjectEntity.restore({
    id: row.id,
    name: row.name,
    description: row.description,
    jiraKey: parseOptional(row.jira_key, parseJiraKey),
    status: row.status as ProjectStatus,
  });
}

function toTask(row: TaskRow): Task {
  return Task.restore({
    id: row.id,
    title: row.title,
    description: row.description,
    projectId: row.project_id,
    jiraTicket: parseOptional(row.jira_ticket, parseJiraTicket),
    status: row.status as TaskStatus,
    completedAt: row.completed_at === null ? null : new Date(row.completed_at),
  });
}
