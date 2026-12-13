import { ConflictError, NotFoundError } from "../domain/errors.ts";
import {
  Project,
  type ProjectInput,
  projectNameKey,
  type ProjectStatus,
} from "../domain/project.ts";
import type {
  OccurrenceRepository,
  ProjectRepository,
  TaskRepository,
  Transactions,
} from "./ports.ts";

export interface ProjectUseCaseDeps {
  projects: ProjectRepository;
  tasks: TaskRepository;
  occurrences: OccurrenceRepository;
  transactions: Transactions;
}

export interface ProjectChanges {
  name?: string;
  description?: string | null;
  jiraKey?: string | null;
}

export class ProjectUseCases {
  readonly #projects: ProjectRepository;
  readonly #tasks: TaskRepository;
  readonly #occurrences: OccurrenceRepository;
  readonly #transactions: Transactions;

  constructor(deps: ProjectUseCaseDeps) {
    this.#projects = deps.projects;
    this.#tasks = deps.tasks;
    this.#occurrences = deps.occurrences;
    this.#transactions = deps.transactions;
  }

  create(input: ProjectInput): Project {
    const project = Project.create(input);
    this.#ensureNameAvailable(project.name, project.id);
    this.#projects.save(project);
    return project;
  }

  update(id: string, changes: ProjectChanges): Project {
    const project = this.get(id);
    if (changes.name !== undefined) {
      project.rename(changes.name);
      this.#ensureNameAvailable(project.name, project.id);
    }
    if (changes.description !== undefined) {
      project.changeDescription(changes.description);
    }
    if (changes.jiraKey !== undefined) {
      project.changeJiraKey(changes.jiraKey);
    }
    this.#projects.save(project);
    return project;
  }

  archive(id: string): Project {
    const project = this.get(id);
    project.archive();
    this.#projects.save(project);
    return project;
  }

  reactivate(id: string): Project {
    const project = this.get(id);
    project.reactivate();
    this.#projects.save(project);
    return project;
  }

  list(status: ProjectStatus = "active"): Project[] {
    return this.#projects.findAll(status);
  }

  get(id: string): Project {
    const project = this.#projects.findById(id);
    if (!project) {
      throw new NotFoundError(`Project ${id} was not found`);
    }
    return project;
  }

  deletionImpact(id: string): { tasks: number; occurrences: number } {
    this.get(id);
    const tasks = this.#tasks.findByProject(id);
    const occurrences = tasks.reduce(
      (count, task) => count + this.#occurrences.listForTask(task.id).length,
      0,
    );
    return { tasks: tasks.length, occurrences };
  }

  delete(id: string): void {
    this.get(id);
    this.#transactions.run(() => {
      for (const task of this.#tasks.findByProject(id)) {
        this.#occurrences.deleteForTask(task.id);
        this.#tasks.delete(task.id);
      }
      this.#projects.delete(id);
    });
  }

  #ensureNameAvailable(name: string, ownId: string): void {
    const existing = this.#projects.findByNameKey(projectNameKey(name));
    if (existing && existing.id !== ownId) {
      throw new ConflictError(
        `A project named "${name}" already exists`,
        "duplicate_name",
      );
    }
  }
}
