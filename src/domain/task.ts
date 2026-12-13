import { type CalendarDate } from "./calendar_date.ts";
import { type JiraTicket, parseJiraTicket } from "./jira.ts";
import { parseOptional, requireNonEmptyText } from "./validation.ts";

export type TaskStatus = "open" | "done";

export interface TaskOccurrence {
  readonly taskId: string;
  readonly date: CalendarDate;
}

export interface TaskInput {
  title: string;
  date: CalendarDate;
  description?: string | null;
  projectId?: string | null;
  jiraTicket?: string | null;
}

export interface TaskState {
  id: string;
  title: string;
  description: string | null;
  projectId: string | null;
  jiraTicket: JiraTicket | null;
  status: TaskStatus;
  completedAt: Date | null;
}

export class Task {
  #state: TaskState;

  private constructor(state: TaskState) {
    this.#state = state;
  }

  static create(input: TaskInput): { task: Task; occurrence: TaskOccurrence } {
    const task = new Task({
      id: crypto.randomUUID(),
      title: requireNonEmptyText(input.title, TASK_TITLE_REQUIRED),
      description: input.description ?? null,
      projectId: input.projectId ?? null,
      jiraTicket: parseOptional(input.jiraTicket, parseJiraTicket),
      status: "open",
      completedAt: null,
    });
    return { task, occurrence: { taskId: task.id, date: input.date } };
  }

  static restore(state: TaskState): Task {
    return new Task({ ...state });
  }

  get id(): string {
    return this.#state.id;
  }

  get title(): string {
    return this.#state.title;
  }

  get description(): string | null {
    return this.#state.description;
  }

  get projectId(): string | null {
    return this.#state.projectId;
  }

  get jiraTicket(): JiraTicket | null {
    return this.#state.jiraTicket;
  }

  get status(): TaskStatus {
    return this.#state.status;
  }

  get completedAt(): Date | null {
    return this.#state.completedAt;
  }

  rename(title: string): void {
    this.#state.title = requireNonEmptyText(title, TASK_TITLE_REQUIRED);
  }

  changeDescription(description: string | null): void {
    this.#state.description = description;
  }

  moveToProject(projectId: string | null): void {
    this.#state.projectId = projectId;
  }

  changeJiraTicket(ticket: string | null): void {
    this.#state.jiraTicket = parseOptional(ticket, parseJiraTicket);
  }

  complete(now: Date): void {
    if (this.#state.status === "done") {
      return;
    }
    this.#state.status = "done";
    this.#state.completedAt = new Date(now.getTime());
  }

  reopen(): void {
    this.#state.status = "open";
    this.#state.completedAt = null;
  }

  toState(): TaskState {
    return { ...this.#state };
  }
}

const TASK_TITLE_REQUIRED = "Task title must not be empty";
