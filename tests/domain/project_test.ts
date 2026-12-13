import assert from "node:assert/strict";
import { Project } from "../../src/domain/project.ts";
import { ValidationError } from "../../src/domain/errors.ts";

Deno.test("creating a project stores it as Active with a trimmed name and an identifier", () => {
  const project = Project.create({
    name: "  Customer Portal  ",
    jiraKey: "CRA",
  });
  assert.equal(project.name, "Customer Portal");
  assert.equal(project.status, "active");
  assert.equal(project.jiraKey, "CRA");
  assert.ok(project.id.length > 0);
});

Deno.test("a project may be created without a description or Jira key", () => {
  const project = Project.create({ name: "Admin" });
  assert.equal(project.description, null);
  assert.equal(project.jiraKey, null);
});

Deno.test("a project name must not be empty after trimming", () => {
  assert.throws(() => Project.create({ name: "   " }), ValidationError);
  const project = Project.create({ name: "Field Service" });
  assert.throws(() => project.rename("  "), ValidationError);
  assert.equal(project.name, "Field Service");
});

Deno.test("creating a project rejects an invalid Jira key", () => {
  assert.throws(
    () => Project.create({ name: "Portal", jiraKey: "cra-1" }),
    ValidationError,
  );
});

Deno.test("archive and reactivate switch the project status", () => {
  const project = Project.create({ name: "Portal" });
  project.archive();
  assert.equal(project.status, "archived");
  project.reactivate();
  assert.equal(project.status, "active");
});

Deno.test("the identifier is assigned on creation and unchanged by rename or Jira key change", () => {
  const first = Project.create({ name: "Portal", jiraKey: "CRA" });
  const second = Project.create({ name: "Portal" });
  assert.notEqual(first.id, second.id);

  const id = first.id;
  first.rename("Portal v2");
  first.changeJiraKey("CPV");
  assert.equal(first.id, id);
  assert.equal(first.jiraKey, "CPV");
});
