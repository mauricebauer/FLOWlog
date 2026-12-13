import assert from "node:assert/strict";
import { ProjectUseCases } from "../../src/application/project_use_cases.ts";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../src/domain/errors.ts";
import {
  InMemoryOccurrenceRepository,
  InMemoryProjectRepository,
  InMemoryTaskRepository,
  InMemoryTransactions,
  seedTask,
} from "../support/in_memory.ts";

function setup() {
  const projects = new InMemoryProjectRepository();
  const tasks = new InMemoryTaskRepository();
  const occurrences = new InMemoryOccurrenceRepository();
  const useCases = new ProjectUseCases({
    projects,
    tasks,
    occurrences,
    transactions: new InMemoryTransactions(),
  });
  return { projects, tasks, occurrences, useCases };
}

Deno.test("create assigns an identifier and stores the project as Active", () => {
  const { projects, useCases } = setup();
  const created = useCases.create({ name: "Customer Portal", jiraKey: "CRA" });
  assert.ok(created.id.length > 0);
  const stored = projects.findById(created.id);
  assert.equal(stored?.name, "Customer Portal");
  assert.equal(stored?.status, "active");
  assert.equal(stored?.jiraKey, "CRA");
});

Deno.test("create rejects an empty name and stores nothing", () => {
  const { projects, useCases } = setup();
  assert.throws(() => useCases.create({ name: " " }), ValidationError);
  assert.equal(projects.findAll().length, 0);
});

Deno.test("duplicate names are rejected case-insensitively after trimming", () => {
  const { projects, useCases } = setup();
  useCases.create({ name: "Customer Portal" });
  assert.throws(
    () => useCases.create({ name: " customer portal " }),
    ConflictError,
  );
  assert.equal(projects.findAll().length, 1);
});

Deno.test("renaming to an existing name is rejected and keeps the old name", () => {
  const { useCases } = setup();
  useCases.create({ name: "Customer Portal" });
  const fieldService = useCases.create({ name: "Field Service" });
  assert.throws(
    () => useCases.update(fieldService.id, { name: " customer PORTAL " }),
    ConflictError,
  );
  assert.equal(useCases.get(fieldService.id).name, "Field Service");
});

Deno.test("a project may be renamed with a different capitalization of its own name", () => {
  const { useCases } = setup();
  const project = useCases.create({ name: "Customer Portal" });
  useCases.update(project.id, { name: "CUSTOMER portal" });
  assert.equal(useCases.get(project.id).name, "CUSTOMER portal");
});

Deno.test("projects may share a Jira key", () => {
  const { useCases } = setup();
  useCases.create({ name: "Customer Portal", jiraKey: "CRA" });
  useCases.create({ name: "Field Service", jiraKey: "CRA" });
  assert.equal(useCases.list().length, 2);
});

Deno.test("changing a project's Jira key keeps the tickets of its existing tasks", () => {
  const { tasks, occurrences, useCases } = setup();
  const project = useCases.create({ name: "Customer Portal", jiraKey: "CRA" });
  const task = seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    projectId: project.id,
    jiraTicket: "CRA-123",
    dates: ["2026-12-14"],
  });
  useCases.update(project.id, { jiraKey: "CPV" });
  assert.equal(useCases.get(project.id).jiraKey, "CPV");
  assert.equal(tasks.findById(task.id)?.jiraTicket, "CRA-123");
});

Deno.test("archive and reactivate change the status and keep the project's tasks", () => {
  const { tasks, occurrences, useCases } = setup();
  const project = useCases.create({ name: "Customer Portal" });
  seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    projectId: project.id,
    dates: ["2026-12-14"],
  });
  useCases.archive(project.id);
  assert.equal(useCases.get(project.id).status, "archived");
  assert.equal(tasks.findByProject(project.id).length, 1);
  useCases.reactivate(project.id);
  assert.equal(useCases.get(project.id).status, "active");
});

Deno.test("list returns Active projects by default and Archived projects on request", () => {
  const { useCases } = setup();
  const active = useCases.create({ name: "Customer Portal" });
  const archived = useCases.create({ name: "Field Service" });
  useCases.archive(archived.id);
  assert.deepEqual(useCases.list().map((project) => project.id), [active.id]);
  assert.deepEqual(useCases.list("archived").map((project) => project.id), [
    archived.id,
  ]);
});

Deno.test("deletion impact counts the project's tasks and their occurrences", () => {
  const { tasks, occurrences, useCases } = setup();
  const project = useCases.create({ name: "Customer Portal" });
  seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    projectId: project.id,
    dates: ["2026-12-14", "2026-12-15"],
  });
  seedTask({ tasks, occurrences }, {
    title: "Review logs",
    projectId: project.id,
    dates: ["2026-12-16"],
  });
  assert.deepEqual(useCases.deletionImpact(project.id), {
    tasks: 2,
    occurrences: 3,
  });
});

Deno.test("delete removes the project, its tasks, and their occurrences only", () => {
  const { projects, tasks, occurrences, useCases } = setup();
  const customer = useCases.create({ name: "Customer Portal" });
  const fieldService = useCases.create({ name: "Field Service" });
  const writeSpec = seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    projectId: customer.id,
    dates: ["2026-12-14", "2026-12-15"],
  });
  const reviewLogs = seedTask({ tasks, occurrences }, {
    title: "Review logs",
    projectId: customer.id,
    dates: ["2026-12-16"],
  });
  const otherTask = seedTask({ tasks, occurrences }, {
    title: "Visit site",
    projectId: fieldService.id,
    dates: ["2026-12-14"],
  });
  const unassigned = seedTask({ tasks, occurrences }, {
    title: "Call supplier",
    dates: ["2026-12-14"],
  });

  useCases.delete(customer.id);

  assert.equal(projects.findById(customer.id), null);
  assert.equal(tasks.findById(writeSpec.id), null);
  assert.equal(tasks.findById(reviewLogs.id), null);
  assert.deepEqual(occurrences.listForTask(writeSpec.id), []);
  assert.deepEqual(occurrences.listForTask(reviewLogs.id), []);
  assert.equal(projects.findById(fieldService.id)?.name, "Field Service");
  assert.equal(tasks.findById(otherTask.id)?.projectId, fieldService.id);
  assert.deepEqual(occurrences.listForTask(otherTask.id), ["2026-12-14"]);
  assert.equal(tasks.findById(unassigned.id)?.projectId, null);
  assert.deepEqual(occurrences.listForTask(unassigned.id), ["2026-12-14"]);
});

Deno.test("operations on an unknown project are rejected as not found", () => {
  const { useCases } = setup();
  assert.throws(() => useCases.get("missing"), NotFoundError);
  assert.throws(() => useCases.archive("missing"), NotFoundError);
  assert.throws(() => useCases.delete("missing"), NotFoundError);
});
