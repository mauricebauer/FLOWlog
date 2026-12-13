import { type JiraKey, parseJiraKey } from "./jira.ts";
import { parseOptional, requireNonEmptyText } from "./validation.ts";

export type ProjectStatus = "active" | "archived";

export interface ProjectInput {
  name: string;
  description?: string | null;
  jiraKey?: string | null;
}

export interface ProjectState {
  id: string;
  name: string;
  description: string | null;
  jiraKey: JiraKey | null;
  status: ProjectStatus;
}

export class Project {
  #state: ProjectState;

  private constructor(state: ProjectState) {
    this.#state = state;
  }

  static create(input: ProjectInput): Project {
    return new Project({
      id: crypto.randomUUID(),
      name: requireNonEmptyText(input.name, PROJECT_NAME_REQUIRED),
      description: input.description ?? null,
      jiraKey: parseOptional(input.jiraKey, parseJiraKey),
      status: "active",
    });
  }

  static restore(state: ProjectState): Project {
    return new Project({ ...state });
  }

  get id(): string {
    return this.#state.id;
  }

  get name(): string {
    return this.#state.name;
  }

  get description(): string | null {
    return this.#state.description;
  }

  get jiraKey(): JiraKey | null {
    return this.#state.jiraKey;
  }

  get status(): ProjectStatus {
    return this.#state.status;
  }

  rename(name: string): void {
    this.#state.name = requireNonEmptyText(name, PROJECT_NAME_REQUIRED);
  }

  changeDescription(description: string | null): void {
    this.#state.description = description;
  }

  changeJiraKey(jiraKey: string | null): void {
    this.#state.jiraKey = parseOptional(jiraKey, parseJiraKey);
  }

  archive(): void {
    this.#state.status = "archived";
  }

  reactivate(): void {
    this.#state.status = "active";
  }

  toState(): ProjectState {
    return { ...this.#state };
  }
}

export function projectNameKey(name: string): string {
  return name.trim().toLowerCase();
}

const PROJECT_NAME_REQUIRED = "Project name must not be empty";
