import {
  type CalendarDate,
  parseCalendarDate,
} from "../../src/domain/calendar_date.ts";
import {
  Project,
  projectNameKey,
  type ProjectState,
  type ProjectStatus,
} from "../../src/domain/project.ts";
import {
  Task,
  type TaskOccurrence,
  type TaskState,
} from "../../src/domain/task.ts";
import type {
  Clock,
  OccurrenceRepository,
  ProjectRepository,
  SettingsRepository,
  TaskRepository,
  TicketOpener,
  Transactions,
} from "../../src/application/ports.ts";

export class InMemoryProjectRepository implements ProjectRepository {
  readonly #projects = new Map<string, ProjectState>();

  findById(id: string): Project | null {
    const state = this.#projects.get(id);
    return state ? Project.restore(state) : null;
  }

  findAll(status?: ProjectStatus): Project[] {
    return [...this.#projects.values()]
      .filter((state) => status === undefined || state.status === status)
      .map((state) => Project.restore(state));
  }

  findByNameKey(nameKey: string): Project | null {
    const state = [...this.#projects.values()].find((candidate) =>
      projectNameKey(candidate.name) === nameKey
    );
    return state ? Project.restore(state) : null;
  }

  save(project: Project): void {
    this.#projects.set(project.id, project.toState());
  }

  delete(id: string): void {
    this.#projects.delete(id);
  }
}

export class InMemoryTaskRepository implements TaskRepository {
  readonly #tasks = new Map<string, TaskState>();

  findById(id: string): Task | null {
    const state = this.#tasks.get(id);
    return state ? Task.restore(state) : null;
  }

  findByIds(ids: readonly string[]): Task[] {
    return ids.flatMap((id) => {
      const task = this.findById(id);
      return task ? [task] : [];
    });
  }

  findByProject(projectId: string): Task[] {
    return [...this.#tasks.values()]
      .filter((state) => state.projectId === projectId)
      .map((state) => Task.restore(state));
  }

  findCompletedBetween(from: Date, to: Date): Task[] {
    return [...this.#tasks.values()]
      .filter((state) =>
        state.completedAt !== null &&
        state.completedAt.getTime() >= from.getTime() &&
        state.completedAt.getTime() < to.getTime()
      )
      .map((state) => Task.restore(state));
  }

  save(task: Task): void {
    this.#tasks.set(task.id, task.toState());
  }

  delete(id: string): void {
    this.#tasks.delete(id);
  }
}

export class InMemoryOccurrenceRepository implements OccurrenceRepository {
  readonly #occurrences: TaskOccurrence[] = [];

  add(occurrence: TaskOccurrence): void {
    const exists = this.#occurrences.some((candidate) =>
      candidate.taskId === occurrence.taskId &&
      candidate.date === occurrence.date
    );
    if (!exists) {
      this.#occurrences.push({ ...occurrence });
    }
  }

  remove(taskId: string, date: CalendarDate): void {
    const index = this.#occurrences.findIndex((candidate) =>
      candidate.taskId === taskId && candidate.date === date
    );
    if (index >= 0) {
      this.#occurrences.splice(index, 1);
    }
  }

  listForTask(taskId: string): CalendarDate[] {
    return this.#occurrences
      .filter((candidate) => candidate.taskId === taskId)
      .map((candidate) => candidate.date);
  }

  taskIdsOn(date: CalendarDate): string[] {
    return this.#occurrences
      .filter((candidate) => candidate.date === date)
      .map((candidate) => candidate.taskId);
  }

  deleteForTask(taskId: string): void {
    for (let index = this.#occurrences.length - 1; index >= 0; index--) {
      if (this.#occurrences[index].taskId === taskId) {
        this.#occurrences.splice(index, 1);
      }
    }
  }
}

export class InMemoryTransactions implements Transactions {
  run<T>(work: () => T): T {
    return work();
  }
}

export class RecordingTicketOpener implements TicketOpener {
  readonly opened: string[] = [];

  open(url: string): Promise<void> {
    this.opened.push(url);
    return Promise.resolve();
  }
}

export class InMemorySettingsRepository implements SettingsRepository {
  readonly #values = new Map<string, string>();

  get(key: string): string | null {
    return this.#values.get(key) ?? null;
  }

  set(key: string, value: string): void {
    this.#values.set(key, value);
  }

  delete(key: string): void {
    this.#values.delete(key);
  }
}

export class FixedClock implements Clock {
  constructor(
    private readonly todayValue: CalendarDate,
    private readonly nowValue: Date,
  ) {}

  today(): CalendarDate {
    return this.todayValue;
  }

  now(): Date {
    return new Date(this.nowValue.getTime());
  }
}

export function seedTask(
  repos: {
    tasks: InMemoryTaskRepository;
    occurrences: InMemoryOccurrenceRepository;
  },
  input: {
    title: string;
    dates: string[];
    projectId?: string | null;
    jiraTicket?: string | null;
    completedAt?: Date;
  },
): Task {
  const [firstDate, ...otherDates] = input.dates.map(parseCalendarDate);
  const { task, occurrence } = Task.create({
    title: input.title,
    projectId: input.projectId ?? null,
    jiraTicket: input.jiraTicket ?? null,
    date: firstDate,
  });
  if (input.completedAt) {
    task.complete(input.completedAt);
  }
  repos.tasks.save(task);
  repos.occurrences.add(occurrence);
  for (const date of otherDates) {
    repos.occurrences.add({ taskId: task.id, date });
  }
  return task;
}
