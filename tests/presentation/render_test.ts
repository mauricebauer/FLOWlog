import assert from "node:assert/strict";
import { renderTaskRow } from "../../src/presentation/web/render.ts";

Deno.test("task titles are escaped so user text cannot inject markup", () => {
  const html = renderTaskRow(
    {
      id: "t1",
      title: "<img src=x onerror=alert(1)>",
      projectName: null,
      jiraTicket: null,
      status: "open",
    },
    "2026-12-14",
    { linkTickets: false },
  );
  assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt;"));
  assert.equal(html.includes("<img"), false);
});

Deno.test("the checkbox is separate from the title, and the title opens the task for editing", () => {
  const html = renderTaskRow(
    {
      id: "t1",
      title: "Write API spec",
      projectName: null,
      jiraTicket: null,
      status: "open",
    },
    "2026-12-14",
    { linkTickets: false },
  );
  assert.match(
    html,
    /<input type="checkbox" data-action="toggle" data-task-id="t1"[^>]*>/,
  );
  assert.match(
    html,
    /<button type="button" class="task-title" data-action="edit-task" data-task-id="t1">Write API spec<\/button>/,
  );
  assert.equal(html.includes("<label"), false);
});

Deno.test("a ticket is a button carrying only its key when a Jira base address is set", () => {
  const html = renderTaskRow(
    {
      id: "t1",
      title: "Write API spec",
      projectName: null,
      jiraTicket: "CRA-123",
      status: "open",
    },
    "2026-12-14",
    { linkTickets: true },
  );
  assert.match(
    html,
    /<button[^>]*data-action="open-ticket"[^>]*data-ticket="CRA-123"[^>]*>CRA-123<\/button>/,
  );
  assert.equal(html.includes("https://"), false);
});

Deno.test("a ticket is a read-only tag when no Jira base address is set", () => {
  const html = renderTaskRow(
    {
      id: "t1",
      title: "Write API spec",
      projectName: null,
      jiraTicket: "CRA-123",
      status: "open",
    },
    "2026-12-14",
    { linkTickets: false },
  );
  assert.ok(html.includes('<span class="chip chip-ticket">CRA-123</span>'));
  assert.equal(html.includes("data-ticket"), false);
});

Deno.test("the project chip is a read-only tag even when a Jira base address is set", () => {
  const html = renderTaskRow(
    {
      id: "t1",
      title: "Write API spec",
      projectName: "Customer Portal",
      jiraTicket: null,
      status: "open",
    },
    "2026-12-14",
    { linkTickets: true },
  );
  assert.ok(html.includes('<span class="chip">Customer Portal</span>'));
  assert.equal(html.includes(">Customer Portal</button>"), false);
});
