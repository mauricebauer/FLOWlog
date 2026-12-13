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
  );
  assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt;"));
  assert.equal(html.includes("<img"), false);
});
