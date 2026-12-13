import type { CalendarDate } from "../domain/calendar_date.ts";
import type { Project, ProjectStatus } from "../domain/project.ts";
import type { Task, TaskOccurrence } from "../domain/task.ts";

export interface ProjectRepository {
  findById(id: string): Project | null;
  findAll(status?: ProjectStatus): Project[];
  findByNameKey(nameKey: string): Project | null;
  save(project: Project): void;
  delete(id: string): void;
}

export interface TaskRepository {
  findById(id: string): Task | null;
  findByIds(ids: readonly string[]): Task[];
  findByProject(projectId: string): Task[];
  findCompletedBetween(from: Date, to: Date): Task[];
  save(task: Task): void;
  delete(id: string): void;
}

export interface OccurrenceRepository {
  add(occurrence: TaskOccurrence): void;
  remove(taskId: string, date: CalendarDate): void;
  listForTask(taskId: string): CalendarDate[];
  taskIdsOn(date: CalendarDate): string[];
  deleteForTask(taskId: string): void;
}

export interface Transactions {
  run<T>(work: () => T): T;
}

export interface SettingsRepository {
  get(key: string): string | null;
  set(key: string, value: string): void;
  delete(key: string): void;
}

export interface TicketOpener {
  open(url: string): Promise<void>;
}

export class BrowserUnavailableError extends Error {}

export interface Clock {
  today(): CalendarDate;
  now(): Date;
}
