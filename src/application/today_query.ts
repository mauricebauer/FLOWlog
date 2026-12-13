import { type CalendarDate, localDayBounds } from "../domain/calendar_date.ts";
import type { ProjectStatus } from "../domain/project.ts";
import type { Task, TaskStatus } from "../domain/task.ts";
import type {
  Clock,
  OccurrenceRepository,
  ProjectRepository,
  TaskRepository,
} from "./ports.ts";

export interface TodayQueryDeps {
  projects: ProjectRepository;
  tasks: TaskRepository;
  occurrences: OccurrenceRepository;
  clock: Clock;
}

export interface TaskView {
  id: string;
  title: string;
  description: string | null;
  projectId: string | null;
  projectName: string | null;
  projectStatus: ProjectStatus | null;
  jiraTicket: string | null;
  status: TaskStatus;
  completedAt: Date | null;
}

export interface TodayView {
  date: CalendarDate;
  planned: TaskView[];
  completed: TaskView[];
}

export class TodayQuery {
  readonly #projects: ProjectRepository;
  readonly #tasks: TaskRepository;
  readonly #occurrences: OccurrenceRepository;
  readonly #clock: Clock;

  constructor(deps: TodayQueryDeps) {
    this.#projects = deps.projects;
    this.#tasks = deps.tasks;
    this.#occurrences = deps.occurrences;
    this.#clock = deps.clock;
  }

  get(date: CalendarDate = this.#clock.today()): TodayView {
    const planned = this.#tasks
      .findByIds(this.#occurrences.taskIdsOn(date))
      .filter((task) => task.status === "open")
      .map((task) => this.#toTaskView(task));
    const { start, end } = localDayBounds(date);
    const completed = this.#tasks
      .findCompletedBetween(start, end)
      .map((task) => this.#toTaskView(task));
    return { date, planned, completed };
  }

  #toTaskView(task: Task): TaskView {
    const project = task.projectId
      ? this.#projects.findById(task.projectId)
      : null;
    return {
      id: task.id,
      title: task.title,
      description: task.description,
      projectId: task.projectId,
      projectName: project?.name ?? null,
      projectStatus: project?.status ?? null,
      jiraTicket: task.jiraTicket,
      status: task.status,
      completedAt: task.completedAt,
    };
  }
}
