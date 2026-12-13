import assert from "node:assert/strict";
import { Task } from "../../src/domain/task.ts";
import { parseCalendarDate } from "../../src/domain/calendar_date.ts";
import { ValidationError } from "../../src/domain/errors.ts";

const today = parseCalendarDate("2026-12-14");
const noon = new Date(2026, 11, 14, 12, 0);
const later = new Date(2026, 11, 14, 15, 30);

Deno.test("creating a task requires a non-empty title", () => {
  assert.throws(
    () => Task.create({ title: "  ", date: today }),
    ValidationError,
  );
});

Deno.test("a new task is Open, has no completion time, and one occurrence on the given date", () => {
  const { task, occurrence } = Task.create({
    title: "Write API spec",
    projectId: "p1",
    date: today,
  });
  assert.equal(task.title, "Write API spec");
  assert.equal(task.status, "open");
  assert.equal(task.completedAt, null);
  assert.equal(occurrence.taskId, task.id);
  assert.equal(occurrence.date, today);
});

Deno.test("a task may exist without a project", () => {
  const { task } = Task.create({ title: "Call supplier", date: today });
  assert.equal(task.projectId, null);
});

Deno.test("complete records the completion time and reopen clears it", () => {
  const { task } = Task.create({ title: "Write API spec", date: today });
  task.complete(noon);
  assert.equal(task.status, "done");
  assert.equal(task.completedAt?.getTime(), noon.getTime());
  task.reopen();
  assert.equal(task.status, "open");
  assert.equal(task.completedAt, null);
});

Deno.test("completing a task that is already done keeps the original completion time", () => {
  const { task } = Task.create({ title: "Write API spec", date: today });
  task.complete(noon);
  task.complete(later);
  assert.equal(task.completedAt?.getTime(), noon.getTime());
});

Deno.test("a Jira ticket is checked for format only and may use a different key than the project", () => {
  const { task } = Task.create({
    title: "Review logs",
    projectId: "p1",
    jiraTicket: "CPV-7",
    date: today,
  });
  assert.equal(task.jiraTicket, "CPV-7");
  assert.throws(
    () =>
      Task.create({ title: "Review logs", jiraTicket: "cra-123", date: today }),
    ValidationError,
  );
});

Deno.test("moving a ticketed task to another project keeps its ticket", () => {
  const { task } = Task.create({
    title: "Review logs",
    projectId: "p1",
    jiraTicket: "CRA-123",
    date: today,
  });
  task.moveToProject("p2");
  assert.equal(task.projectId, "p2");
  assert.equal(task.jiraTicket, "CRA-123");
});

Deno.test("edits keep the task identifier", () => {
  const { task } = Task.create({
    title: "Review logs",
    projectId: "p1",
    date: today,
  });
  const id = task.id;
  task.rename("Review logs v2");
  task.moveToProject(null);
  task.changeJiraTicket("CRA-9");
  assert.equal(task.id, id);
});
