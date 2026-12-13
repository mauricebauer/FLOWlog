import assert from "node:assert/strict";
import { TaskUseCases } from "../../src/application/task_use_cases.ts";
import { parseCalendarDate } from "../../src/domain/calendar_date.ts";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../src/domain/errors.ts";
import { Project } from "../../src/domain/project.ts";
import {
  FixedClock,
  InMemoryOccurrenceRepository,
  InMemoryProjectRepository,
  InMemoryTaskRepository,
  InMemoryTransactions,
  seedTask,
} from "../support/in_memory.ts";

const today = parseCalendarDate("2026-12-14");
const clockNow = new Date(2026, 11, 14, 9, 0);

function setup() {
  const projects = new InMemoryProjectRepository();
  const tasks = new InMemoryTaskRepository();
  const occurrences = new InMemoryOccurrenceRepository();
  const useCases = new TaskUseCases({
    projects,
    tasks,
    occurrences,
    transactions: new InMemoryTransactions(),
    clock: new FixedClock(today, clockNow),
  });
  return { projects, tasks, occurrences, useCases };
}

function storeProject(
  projects: InMemoryProjectRepository,
  name: string,
  archived = false,
): Project {
  const project = Project.create({ name });
  if (archived) {
    project.archive();
  }
  projects.save(project);
  return project;
}

Deno.test("a task without a project gets one occurrence on today's date", () => {
  const { occurrences, useCases } = setup();
  const task = useCases.create({ title: "Call supplier" });
  assert.equal(task.projectId, null);
  assert.equal(task.status, "open");
  assert.deepEqual(occurrences.listForTask(task.id), [today]);
});

Deno.test("a task created in an active project gets its first occurrence on the viewed date", () => {
  const { projects, occurrences, useCases } = setup();
  const portal = storeProject(projects, "Customer Portal");
  const task = useCases.create({
    title: "Write API spec",
    projectId: portal.id,
    date: parseCalendarDate("2026-12-16"),
  });
  assert.equal(task.projectId, portal.id);
  assert.deepEqual(occurrences.listForTask(task.id), ["2026-12-16"]);
});

Deno.test("a task cannot be created in an archived project and nothing is stored", () => {
  const { projects, tasks, useCases } = setup();
  const archived = storeProject(projects, "Field Service", true);
  assert.throws(
    () => useCases.create({ title: "Visit site", projectId: archived.id }),
    ConflictError,
  );
  assert.equal(tasks.findByProject(archived.id).length, 0);
});

Deno.test("a task cannot be created in an unknown project", () => {
  const { useCases } = setup();
  assert.throws(
    () => useCases.create({ title: "Visit site", projectId: "missing" }),
    NotFoundError,
  );
});

Deno.test("update rejects an invalid Jira ticket and keeps the previous one", () => {
  const { tasks, occurrences, useCases } = setup();
  const task = seedTask({ tasks, occurrences }, {
    title: "Review logs",
    jiraTicket: "CRA-123",
    dates: ["2026-12-14"],
  });
  assert.throws(
    () => useCases.update(task.id, { jiraTicket: "cra-123" }),
    ValidationError,
  );
  assert.equal(tasks.findById(task.id)?.jiraTicket, "CRA-123");
});

Deno.test("complete records the completion time and reopen clears it", () => {
  const { tasks, occurrences, useCases } = setup();
  const task = seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    dates: ["2026-12-14"],
  });
  assert.equal(useCases.complete(task.id).status, "done");
  assert.equal(
    tasks.findById(task.id)?.completedAt?.getTime(),
    clockNow.getTime(),
  );
  assert.equal(useCases.reopen(task.id).status, "open");
  assert.equal(tasks.findById(task.id)?.completedAt, null);
});

Deno.test("linking a task to a date it already has keeps a single occurrence", () => {
  const { tasks, occurrences, useCases } = setup();
  const task = seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    dates: ["2026-12-14"],
  });
  useCases.link(task.id, parseCalendarDate("2026-12-15"));
  useCases.link(task.id, parseCalendarDate("2026-12-15"));
  assert.deepEqual(occurrences.listForTask(task.id), [
    "2026-12-14",
    "2026-12-15",
  ]);
});

Deno.test("unlinking one occurrence keeps the task while another occurrence remains", () => {
  const { tasks, occurrences, useCases } = setup();
  const task = seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    dates: ["2026-12-14", "2026-12-15"],
  });
  useCases.unlink(task.id, parseCalendarDate("2026-12-14"));
  assert.deepEqual(occurrences.listForTask(task.id), ["2026-12-15"]);
  assert.ok(tasks.findById(task.id));
});

Deno.test("unlinking the last occurrence is refused until the task is deleted", () => {
  const { tasks, occurrences, useCases } = setup();
  const task = seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    dates: ["2026-12-14"],
  });
  assert.throws(
    () => useCases.unlink(task.id, today),
    (error: unknown) =>
      error instanceof ConflictError && error.code === "last_occurrence",
  );
  assert.ok(tasks.findById(task.id));
  assert.deepEqual(occurrences.listForTask(task.id), [today]);
});

Deno.test("delete removes the task and its occurrences", () => {
  const { tasks, occurrences, useCases } = setup();
  const task = seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    dates: ["2026-12-14"],
  });
  useCases.delete(task.id);
  assert.equal(tasks.findById(task.id), null);
  assert.deepEqual(occurrences.listForTask(task.id), []);
});

Deno.test("moving a completed task keeps its status and occurrences", () => {
  const { projects, tasks, occurrences, useCases } = setup();
  const portal = storeProject(projects, "Customer Portal");
  const field = storeProject(projects, "Field Service");
  const task = seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    projectId: portal.id,
    dates: ["2026-12-14"],
  });
  useCases.complete(task.id);
  useCases.move(task.id, field.id);
  assert.equal(tasks.findById(task.id)?.projectId, field.id);
  assert.equal(tasks.findById(task.id)?.status, "done");
  assert.deepEqual(occurrences.listForTask(task.id), ["2026-12-14"]);
});

Deno.test("a task cannot be moved into an archived project and keeps its current project", () => {
  const { projects, tasks, occurrences, useCases } = setup();
  const portal = storeProject(projects, "Customer Portal");
  const archived = storeProject(projects, "Field Service", true);
  const task = seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    projectId: portal.id,
    dates: ["2026-12-14"],
  });
  assert.throws(() => useCases.move(task.id, archived.id), ConflictError);
  assert.equal(tasks.findById(task.id)?.projectId, portal.id);
});

Deno.test("removing a task's project keeps its occurrences", () => {
  const { projects, tasks, occurrences, useCases } = setup();
  const portal = storeProject(projects, "Customer Portal");
  const task = seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    projectId: portal.id,
    dates: ["2026-12-14"],
  });
  useCases.move(task.id, null);
  assert.equal(tasks.findById(task.id)?.projectId, null);
  assert.deepEqual(occurrences.listForTask(task.id), ["2026-12-14"]);
});
