import assert from "node:assert/strict";
import { createApi } from "../../src/presentation/api.ts";
import { ProjectUseCases } from "../../src/application/project_use_cases.ts";
import { SettingsUseCases } from "../../src/application/settings_use_cases.ts";
import { TaskUseCases } from "../../src/application/task_use_cases.ts";
import { TodayQuery } from "../../src/application/today_query.ts";
import { BrowserUnavailableError } from "../../src/application/ports.ts";
import { parseCalendarDate } from "../../src/domain/calendar_date.ts";
import {
  FixedClock,
  InMemoryOccurrenceRepository,
  InMemoryProjectRepository,
  InMemorySettingsRepository,
  InMemoryTaskRepository,
  InMemoryTransactions,
  RecordingTicketOpener,
} from "../support/in_memory.ts";

interface SetupOptions {
  settings?: InMemorySettingsRepository;
  opener?: { open(url: string): Promise<void> };
}

function setup(options: SetupOptions = {}) {
  const projects = new InMemoryProjectRepository();
  const tasks = new InMemoryTaskRepository();
  const occurrences = new InMemoryOccurrenceRepository();
  const transactions = new InMemoryTransactions();
  const clock = new FixedClock(
    parseCalendarDate("2026-12-14"),
    new Date(2026, 11, 14, 10, 0),
  );
  return createApi({
    projects: new ProjectUseCases({
      projects,
      tasks,
      occurrences,
      transactions,
    }),
    tasks: new TaskUseCases({
      projects,
      tasks,
      occurrences,
      transactions,
      clock,
    }),
    today: new TodayQuery({ projects, tasks, occurrences, clock }),
    settings: new SettingsUseCases({
      settings: options.settings ?? new InMemorySettingsRepository(),
      transactions,
    }),
    tickets: options.opener ?? new RecordingTicketOpener(),
  });
}

type Handler = ReturnType<typeof setup>;

function call(
  handler: Handler,
  method: string,
  path: string,
  body?: unknown,
): Promise<Response> {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { "content-type": "application/json" };
    init.body = typeof body === "string" ? body : JSON.stringify(body);
  }
  return handler(new Request(`http://localhost${path}`, init));
}

// deno-lint-ignore no-explicit-any
async function json(response: Response): Promise<any> {
  return await response.json();
}

Deno.test("POST /api/projects creates a project and returns 201", async () => {
  const handler = setup();
  const response = await call(handler, "POST", "/api/projects", {
    name: "Customer Portal",
    jiraKey: "CRA",
  });
  assert.equal(response.status, 201);
  const body = await json(response);
  assert.ok(body.id);
  assert.equal(body.name, "Customer Portal");
  assert.equal(body.jiraKey, "CRA");
  assert.equal(body.status, "active");
});

Deno.test("project validation errors return 400 and duplicate names return 409", async () => {
  const handler = setup();
  const empty = await call(handler, "POST", "/api/projects", { name: " " });
  assert.equal(empty.status, 400);
  assert.equal((await json(empty)).error.code, "validation_error");

  await call(handler, "POST", "/api/projects", { name: "Customer Portal" });
  const duplicate = await call(handler, "POST", "/api/projects", {
    name: " customer portal ",
  });
  assert.equal(duplicate.status, 409);
  assert.equal((await json(duplicate)).error.code, "duplicate_name");
});

Deno.test("GET /api/projects lists active projects by default and archived ones on request", async () => {
  const handler = setup();
  await call(handler, "POST", "/api/projects", { name: "Customer Portal" });
  const archived = await json(
    await call(handler, "POST", "/api/projects", { name: "Field Service" }),
  );
  await call(handler, "POST", `/api/projects/${archived.id}/archive`);

  const active = await json(await call(handler, "GET", "/api/projects"));
  assert.deepEqual(active.map((project: { name: string }) => project.name), [
    "Customer Portal",
  ]);
  const onlyArchived = await json(
    await call(handler, "GET", "/api/projects?status=archived"),
  );
  assert.deepEqual(
    onlyArchived.map((project: { name: string }) => project.name),
    ["Field Service"],
  );
});

Deno.test("PATCH edits a project and DELETE removes it after the impact is known", async () => {
  const handler = setup();
  const project = await json(
    await call(handler, "POST", "/api/projects", { name: "Customer Portal" }),
  );
  await call(handler, "POST", "/api/tasks", {
    title: "Write API spec",
    projectId: project.id,
    date: "2026-12-14",
  });

  const patched = await call(handler, "PATCH", `/api/projects/${project.id}`, {
    name: "Customer Portal v2",
  });
  assert.equal(patched.status, 200);
  assert.equal((await json(patched)).name, "Customer Portal v2");

  const impact = await json(
    await call(handler, "GET", `/api/projects/${project.id}/deletion-impact`),
  );
  assert.deepEqual(impact, { tasks: 1, occurrences: 1 });

  const deleted = await call(handler, "DELETE", `/api/projects/${project.id}`);
  assert.equal(deleted.status, 204);
  assert.equal(
    (await call(handler, "GET", `/api/projects/${project.id}`)).status,
    404,
  );
});

Deno.test("POST /api/tasks creates a task on the given date and GET returns it with its occurrences", async () => {
  const handler = setup();
  const project = await json(
    await call(handler, "POST", "/api/projects", { name: "Customer Portal" }),
  );
  const response = await call(handler, "POST", "/api/tasks", {
    title: "Write API spec",
    projectId: project.id,
    date: "2026-12-16",
  });
  assert.equal(response.status, 201);
  const task = await json(response);

  assert.equal(
    (await json(await call(handler, "GET", `/api/tasks/${task.id}`))).title,
    "Write API spec",
  );
  assert.deepEqual(
    (await json(
      await call(handler, "GET", `/api/tasks/${task.id}/occurrences`),
    )).dates,
    ["2026-12-16"],
  );
});

Deno.test("task creation returns 409 for an archived project and 400 for an invalid date", async () => {
  const handler = setup();
  const project = await json(
    await call(handler, "POST", "/api/projects", { name: "Field Service" }),
  );
  await call(handler, "POST", `/api/projects/${project.id}/archive`);

  const archived = await call(handler, "POST", "/api/tasks", {
    title: "Visit site",
    projectId: project.id,
  });
  assert.equal(archived.status, 409);
  assert.equal((await json(archived)).error.code, "project_archived");

  const badDate = await call(handler, "POST", "/api/tasks", {
    title: "Visit site",
    date: "2026-02-30",
  });
  assert.equal(badDate.status, 400);
});

Deno.test("occurrences can be linked and the last one returns 409 until the task is deleted", async () => {
  const handler = setup();
  const task = await json(
    await call(handler, "POST", "/api/tasks", { title: "Write API spec" }),
  );

  const linked = await call(
    handler,
    "POST",
    `/api/tasks/${task.id}/occurrences`,
    { date: "2026-12-15" },
  );
  assert.equal(linked.status, 201);
  const invalid = await call(
    handler,
    "POST",
    `/api/tasks/${task.id}/occurrences`,
    { date: "15.12.2026" },
  );
  assert.equal(invalid.status, 400);

  await call(handler, "DELETE", `/api/tasks/${task.id}/occurrences/2026-12-14`);
  const last = await call(
    handler,
    "DELETE",
    `/api/tasks/${task.id}/occurrences/2026-12-15`,
  );
  assert.equal(last.status, 409);
  assert.equal((await json(last)).error.code, "last_occurrence");

  assert.equal(
    (await call(handler, "DELETE", `/api/tasks/${task.id}`)).status,
    204,
  );
  assert.equal(
    (await call(handler, "GET", `/api/tasks/${task.id}`)).status,
    404,
  );
});

Deno.test("complete and reopen change the task status", async () => {
  const handler = setup();
  const task = await json(
    await call(handler, "POST", "/api/tasks", { title: "Write API spec" }),
  );
  const done = await json(
    await call(handler, "POST", `/api/tasks/${task.id}/complete`),
  );
  assert.equal(done.status, "done");
  assert.ok(done.completedAt);
  const reopened = await json(
    await call(handler, "POST", `/api/tasks/${task.id}/reopen`),
  );
  assert.equal(reopened.status, "open");
  assert.equal(reopened.completedAt, null);
});

Deno.test("GET /api/today returns the planned and completed tasks for the date, defaulting to today", async () => {
  const handler = setup();
  await call(handler, "POST", "/api/tasks", {
    title: "Write API spec",
    date: "2026-12-14",
  });
  await call(handler, "POST", "/api/tasks", {
    title: "Call supplier",
    date: "2026-12-13",
  });

  const view = await json(
    await call(handler, "GET", "/api/today?date=2026-12-14"),
  );
  assert.equal(view.date, "2026-12-14");
  assert.deepEqual(view.planned.map((task: { title: string }) => task.title), [
    "Write API spec",
  ]);

  const defaults = await json(await call(handler, "GET", "/api/today"));
  assert.equal(defaults.date, "2026-12-14");

  assert.equal(
    (await call(handler, "GET", "/api/today?date=2026-02-30")).status,
    400,
  );
});

Deno.test("unknown routes return 404 and malformed JSON returns 400", async () => {
  const handler = setup();
  assert.equal((await call(handler, "GET", "/api/unknown")).status, 404);
  const malformed = await call(handler, "POST", "/api/projects", "{not json");
  assert.equal(malformed.status, 400);
  assert.equal((await json(malformed)).error.code, "invalid_json");
});

Deno.test("GET /api/settings returns the theme and Jira base address, with defaults before anything is saved", async () => {
  const handler = setup();
  assert.deepEqual(
    await json(await call(handler, "GET", "/api/settings")),
    { theme: "system", jiraBaseUrl: null },
  );
});

Deno.test("PATCH /api/settings rejects a non-https Jira address with 400 and keeps the previous address", async () => {
  const handler = setup();
  await call(handler, "PATCH", "/api/settings", {
    jiraBaseUrl: "https://acme.atlassian.net/browse/",
  });
  const rejected = await call(handler, "PATCH", "/api/settings", {
    jiraBaseUrl: "http://acme.atlassian.net/browse/",
  });
  assert.equal(rejected.status, 400);
  assert.equal((await json(rejected)).error.code, "validation_error");
  assert.equal(
    (await json(await call(handler, "GET", "/api/settings"))).jiraBaseUrl,
    "https://acme.atlassian.net/browse/",
  );
});

Deno.test("settings saved through PATCH persist across a new API instance", async () => {
  const settings = new InMemorySettingsRepository();
  await call(setup({ settings }), "PATCH", "/api/settings", {
    theme: "dark",
    jiraBaseUrl: "https://acme.atlassian.net/browse",
  });
  const restarted = await json(
    await call(setup({ settings }), "GET", "/api/settings"),
  );
  assert.deepEqual(restarted, {
    theme: "dark",
    jiraBaseUrl: "https://acme.atlassian.net/browse/",
  });
});

Deno.test("POST /api/jira/open opens the ticket under the saved base address", async () => {
  const opener = new RecordingTicketOpener();
  const handler = setup({ opener });
  await call(handler, "PATCH", "/api/settings", {
    jiraBaseUrl: "https://acme.atlassian.net/browse/",
  });
  const response = await call(handler, "POST", "/api/jira/open", {
    ticket: "CRA-123",
  });
  assert.equal(response.status, 204);
  assert.deepEqual(opener.opened, [
    "https://acme.atlassian.net/browse/CRA-123",
  ]);
});

Deno.test("POST /api/jira/open returns 409 when no base address is set and 400 for a malformed ticket", async () => {
  const opener = new RecordingTicketOpener();
  const handler = setup({ opener });
  const noBase = await call(handler, "POST", "/api/jira/open", {
    ticket: "CRA-123",
  });
  assert.equal(noBase.status, 409);
  assert.equal((await json(noBase)).error.code, "jira_base_url_missing");

  await call(handler, "PATCH", "/api/settings", {
    jiraBaseUrl: "https://acme.atlassian.net/browse/",
  });
  const malformed = await call(handler, "POST", "/api/jira/open", {
    ticket: "cra-123",
  });
  assert.equal(malformed.status, 400);
  assert.deepEqual(opener.opened, []);
});

Deno.test("POST /api/jira/open returns 502 when the browser cannot be opened", async () => {
  const handler = setup({
    opener: {
      open: () => Promise.reject(new BrowserUnavailableError("no browser")),
    },
  });
  await call(handler, "PATCH", "/api/settings", {
    jiraBaseUrl: "https://acme.atlassian.net/browse/",
  });
  const response = await call(handler, "POST", "/api/jira/open", {
    ticket: "CRA-123",
  });
  assert.equal(response.status, 502);
  assert.equal((await json(response)).error.code, "browser_unavailable");
});
