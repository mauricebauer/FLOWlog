import type { CalendarDate } from "../domain/calendar_date.ts";
import { ConflictError, NotFoundError } from "../domain/errors.ts";
import { Task } from "../domain/task.ts";
import type {
  Clock,
  OccurrenceRepository,
  ProjectRepository,
  TaskRepository,
  Transactions,
} from "./ports.ts";

export interface TaskUseCaseDeps {
  tasks: TaskRepository;
  occurrences: OccurrenceRepository;
  projects: ProjectRepository;
  transactions: Transactions;
  clock: Clock;
}

export interface NewTask {
  title: string;
  description?: string | null;
  projectId?: string | null;
  jiraTicket?: string | null;
  date?: CalendarDate;
}

export interface TaskChanges {
  title?: string;
  description?: string | null;
  jiraTicket?: string | null;
}

export class TaskUseCases {
  readonly #tasks: TaskRepository;
  readonly #occurrences: OccurrenceRepository;
  readonly #projects: ProjectRepository;
  readonly #transactions: Transactions;
  readonly #clock: Clock;

  constructor(deps: TaskUseCaseDeps) {
    this.#tasks = deps.tasks;
    this.#occurrences = deps.occurrences;
    this.#projects = deps.projects;
    this.#transactions = deps.transactions;
    this.#clock = deps.clock;
  }

  create(input: NewTask): Task {
    if (input.projectId) {
      this.#requireActiveProject(input.projectId);
    }
    const { task, occurrence } = Task.create({
      title: input.title,
      description: input.description,
      projectId: input.projectId,
      jiraTicket: input.jiraTicket,
      date: input.date ?? this.#clock.today(),
    });
    this.#transactions.run(() => {
      this.#tasks.save(task);
      this.#occurrences.add(occurrence);
    });
    return task;
  }

  get(id: string): Task {
    const task = this.#tasks.findById(id);
    if (!task) {
      throw new NotFoundError(`Task ${id} was not found`);
    }
    return task;
  }

  update(id: string, changes: TaskChanges): Task {
    const task = this.get(id);
    if (changes.title !== undefined) {
      task.rename(changes.title);
    }
    if (changes.description !== undefined) {
      task.changeDescription(changes.description);
    }
    if (changes.jiraTicket !== undefined) {
      task.changeJiraTicket(changes.jiraTicket);
    }
    this.#tasks.save(task);
    return task;
  }

  move(id: string, projectId: string | null): Task {
    const task = this.get(id);
    if (projectId !== null) {
      this.#requireActiveProject(projectId);
    }
    task.moveToProject(projectId);
    this.#tasks.save(task);
    return task;
  }

  complete(id: string): Task {
    const task = this.get(id);
    task.complete(this.#clock.now());
    this.#tasks.save(task);
    return task;
  }

  reopen(id: string): Task {
    const task = this.get(id);
    task.reopen();
    this.#tasks.save(task);
    return task;
  }

  occurrenceDates(id: string): CalendarDate[] {
    this.get(id);
    return this.#occurrences.listForTask(id);
  }

  link(id: string, date: CalendarDate): void {
    this.get(id);
    this.#occurrences.add({ taskId: id, date });
  }

  unlink(id: string, date: CalendarDate): void {
    this.get(id);
    const dates = this.#occurrences.listForTask(id);
    if (!dates.includes(date)) {
      throw new NotFoundError(`Task ${id} is not scheduled on ${date}`);
    }
    if (dates.length === 1) {
      throw new ConflictError(
        "Removing the last occurrence deletes the task; confirm the deletion first",
        "last_occurrence",
      );
    }
    this.#occurrences.remove(id, date);
  }

  delete(id: string): void {
    this.get(id);
    this.#transactions.run(() => {
      this.#occurrences.deleteForTask(id);
      this.#tasks.delete(id);
    });
  }

  #requireActiveProject(projectId: string): void {
    const project = this.#projects.findById(projectId);
    if (!project) {
      throw new NotFoundError(`Project ${projectId} was not found`);
    }
    if (project.status === "archived") {
      throw new ConflictError(
        "Archived projects cannot receive tasks",
        "project_archived",
      );
    }
  }
}
