import { parseCalendarDate } from "../domain/calendar_date.ts";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../domain/errors.ts";
import { type Project, type ProjectStatus } from "../domain/project.ts";
import { type Task } from "../domain/task.ts";
import type {
  ProjectChanges,
  ProjectUseCases,
} from "../application/project_use_cases.ts";
import type {
  NewTask,
  TaskChanges,
  TaskUseCases,
} from "../application/task_use_cases.ts";
import type { TaskView, TodayQuery } from "../application/today_query.ts";
import type { SettingsUseCases } from "../application/settings_use_cases.ts";
import {
  BrowserUnavailableError,
  type TicketOpener,
} from "../application/ports.ts";
import { parseJiraTicket } from "../domain/jira.ts";

export interface ApiDeps {
  projects: ProjectUseCases;
  tasks: TaskUseCases;
  today: TodayQuery;
  settings: SettingsUseCases;
  tickets: TicketOpener;
}

type Body = Record<string, unknown>;

class RequestError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

export function createApi(
  deps: ApiDeps,
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      return await route(deps, request);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

async function route(deps: ApiDeps, request: Request): Promise<Response> {
  const url = new URL(request.url);
  const [root, resource, id, action, extra] = url.pathname.split("/").filter(
    Boolean,
  );
  if (root !== "api") {
    throw new NotFoundError("Route not found");
  }
  if (resource === "today" && !id && request.method === "GET") {
    const date = url.searchParams.get("date");
    const view = deps.today.get(
      date === null ? undefined : parseCalendarDate(date),
    );
    return json({
      date: view.date,
      planned: view.planned.map(taskViewJson),
      completed: view.completed.map(taskViewJson),
    });
  }
  if (resource === "settings" && !id && request.method === "GET") {
    return json(deps.settings.get());
  }
  if (resource === "settings" && !id && request.method === "PATCH") {
    const body = await readBody(request);
    return json(deps.settings.update({
      theme: field(body, "theme"),
      jiraBaseUrl: field(body, "jiraBaseUrl", true),
    }));
  }
  if (resource === "jira" && id === "open" && request.method === "POST") {
    await openTicket(deps, await readBody(request));
    return noContent();
  }
  if (resource === "projects") {
    return projectRoute(
      deps,
      request,
      id,
      action,
      url.searchParams.get("status"),
    );
  }
  if (resource === "tasks") {
    return taskRoute(deps, request, id, action, extra);
  }
  throw new NotFoundError("Route not found");
}

async function projectRoute(
  deps: ApiDeps,
  request: Request,
  id: string | undefined,
  action: string | undefined,
  status: string | null,
): Promise<Response> {
  const { method } = request;
  const projects = deps.projects;
  if (!id && method === "POST") {
    return json(
      projectJson(projects.create(projectInput(await readBody(request)))),
      201,
    );
  }
  if (!id && method === "GET") {
    return json(projects.list(parseStatus(status)).map(projectJson));
  }
  if (id && !action && method === "GET") {
    return json(projectJson(projects.get(id)));
  }
  if (id && !action && method === "PATCH") {
    return json(
      projectJson(projects.update(id, projectChanges(await readBody(request)))),
    );
  }
  if (id && !action && method === "DELETE") {
    projects.delete(id);
    return noContent();
  }
  if (id && action === "archive" && method === "POST") {
    return json(projectJson(projects.archive(id)));
  }
  if (id && action === "reactivate" && method === "POST") {
    return json(projectJson(projects.reactivate(id)));
  }
  if (id && action === "deletion-impact" && method === "GET") {
    return json(projects.deletionImpact(id));
  }
  throw new NotFoundError("Route not found");
}

async function taskRoute(
  deps: ApiDeps,
  request: Request,
  id: string | undefined,
  action: string | undefined,
  extra: string | undefined,
): Promise<Response> {
  const { method } = request;
  const tasks = deps.tasks;
  if (!id && method === "POST") {
    return json(
      taskJson(tasks.create(newTaskInput(await readBody(request)))),
      201,
    );
  }
  if (id && !action && method === "GET") {
    return json(taskJson(tasks.get(id)));
  }
  if (id && !action && method === "PATCH") {
    const body = await readBody(request);
    let task = tasks.update(id, taskChanges(body));
    const projectId = field(body, "projectId", true);
    if (projectId !== undefined) {
      task = tasks.move(id, projectId);
    }
    return json(taskJson(task));
  }
  if (id && !action && method === "DELETE") {
    tasks.delete(id);
    return noContent();
  }
  if (id && action === "complete" && method === "POST") {
    return json(taskJson(tasks.complete(id)));
  }
  if (id && action === "reopen" && method === "POST") {
    return json(taskJson(tasks.reopen(id)));
  }
  if (id && action === "occurrences" && !extra && method === "GET") {
    return json({ dates: tasks.occurrenceDates(id) });
  }
  if (id && action === "occurrences" && !extra && method === "POST") {
    tasks.link(id, requiredDate(await readBody(request), "date"));
    return json({ dates: tasks.occurrenceDates(id) }, 201);
  }
  if (id && action === "occurrences" && extra && method === "DELETE") {
    tasks.unlink(id, parseCalendarDate(extra));
    return noContent();
  }
  throw new NotFoundError("Route not found");
}

async function readBody(request: Request): Promise<Body> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new RequestError("Request body must be valid JSON", "invalid_json");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new RequestError(
      "Request body must be a JSON object",
      "invalid_body",
    );
  }
  return body as Body;
}

function field(
  body: Body,
  key: string,
  nullable: true,
): string | null | undefined;
function field(body: Body, key: string, nullable?: false): string | undefined;
function field(
  body: Body,
  key: string,
  nullable = false,
): string | null | undefined {
  if (!(key in body)) {
    return undefined;
  }
  const value = body[key];
  if (value === null && nullable) {
    return null;
  }
  if (typeof value === "string") {
    return value;
  }
  throw new RequestError(`${key} must be a string`, "invalid_field");
}

function requiredText(body: Body, key: string): string {
  const value = field(body, key);
  if (value === undefined) {
    throw new ValidationError(`${key} is required`);
  }
  return value;
}

async function openTicket(deps: ApiDeps, body: Body): Promise<void> {
  const ticket = parseJiraTicket(requiredText(body, "ticket"));
  const baseUrl = deps.settings.get().jiraBaseUrl;
  if (baseUrl === null) {
    throw new ConflictError(
      "Set a Jira base address in settings to open tickets",
      "jira_base_url_missing",
    );
  }
  await deps.tickets.open(`${baseUrl}${ticket}`);
}

function requiredDate(body: Body, key: string) {
  return parseCalendarDate(requiredText(body, key));
}

function projectInput(body: Body) {
  return {
    name: requiredText(body, "name"),
    description: field(body, "description", true),
    jiraKey: field(body, "jiraKey", true),
  };
}

function projectChanges(body: Body): ProjectChanges {
  return {
    name: field(body, "name"),
    description: field(body, "description", true),
    jiraKey: field(body, "jiraKey", true),
  };
}

function newTaskInput(body: Body): NewTask {
  const date = field(body, "date");
  return {
    title: requiredText(body, "title"),
    description: field(body, "description", true),
    projectId: field(body, "projectId", true),
    jiraTicket: field(body, "jiraTicket", true),
    date: date === undefined ? undefined : parseCalendarDate(date),
  };
}

function taskChanges(body: Body): TaskChanges {
  return {
    title: field(body, "title"),
    description: field(body, "description", true),
    jiraTicket: field(body, "jiraTicket", true),
  };
}

function parseStatus(value: string | null): ProjectStatus | undefined {
  if (value === null) {
    return undefined;
  }
  if (value === "active" || value === "archived") {
    return value;
  }
  throw new ValidationError("status must be active or archived");
}

function projectJson(project: Project) {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    jiraKey: project.jiraKey,
    status: project.status,
  };
}

function taskJson(task: Task) {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    projectId: task.projectId,
    jiraTicket: task.jiraTicket,
    status: task.status,
    completedAt: task.completedAt?.toISOString() ?? null,
  };
}

function taskViewJson(view: TaskView) {
  return { ...view, completedAt: view.completedAt?.toISOString() ?? null };
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function noContent(): Response {
  return new Response(null, { status: 204 });
}

function errorResponse(error: unknown): Response {
  if (error instanceof RequestError) {
    return errorJson(400, error.code, error.message);
  }
  if (error instanceof ValidationError) {
    return errorJson(400, "validation_error", error.message);
  }
  if (error instanceof NotFoundError) {
    return errorJson(404, "not_found", error.message);
  }
  if (error instanceof ConflictError) {
    return errorJson(409, error.code, error.message);
  }
  if (error instanceof BrowserUnavailableError) {
    return errorJson(502, "browser_unavailable", error.message);
  }
  console.error(error);
  return errorJson(500, "internal_error", "Unexpected error");
}

function errorJson(status: number, code: string, message: string): Response {
  return json({ error: { code, message } }, status);
}
