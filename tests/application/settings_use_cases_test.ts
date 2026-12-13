import assert from "node:assert/strict";
import { SettingsUseCases } from "../../src/application/settings_use_cases.ts";
import { ValidationError } from "../../src/domain/errors.ts";
import {
  InMemorySettingsRepository,
  InMemoryTransactions,
} from "../support/in_memory.ts";

function setup() {
  const settings = new InMemorySettingsRepository();
  const useCases = new SettingsUseCases({
    settings,
    transactions: new InMemoryTransactions(),
  });
  return { settings, useCases };
}

Deno.test("an absent theme reads as follow the system and an absent address reads as null", () => {
  const { useCases } = setup();
  assert.deepEqual(useCases.get(), { theme: "system", jiraBaseUrl: null });
});

Deno.test("an invalid Jira address leaves the previous address and the theme unchanged", () => {
  const { useCases } = setup();
  useCases.update({
    theme: "dark",
    jiraBaseUrl: "https://acme.atlassian.net/browse/",
  });
  assert.throws(
    () =>
      useCases.update({
        theme: "light",
        jiraBaseUrl: "http://acme.atlassian.net/browse/",
      }),
    ValidationError,
  );
  assert.deepEqual(useCases.get(), {
    theme: "dark",
    jiraBaseUrl: "https://acme.atlassian.net/browse/",
  });
});

Deno.test("a cleared address removes the setting", () => {
  const { settings, useCases } = setup();
  useCases.update({ jiraBaseUrl: "https://acme.atlassian.net/browse/" });
  useCases.update({ jiraBaseUrl: "   " });
  assert.equal(useCases.get().jiraBaseUrl, null);
  assert.equal(settings.get("jira_base_url"), null);
});

Deno.test("choosing System removes the stored theme so it reads as system again", () => {
  const { settings, useCases } = setup();
  useCases.update({ theme: "dark" });
  assert.equal(useCases.update({ theme: "system" }).theme, "system");
  assert.equal(settings.get("theme"), null);
});

Deno.test("a partial update changes only the fields it names", () => {
  const { useCases } = setup();
  useCases.update({ jiraBaseUrl: "https://acme.atlassian.net/browse" });
  const updated = useCases.update({ theme: "light" });
  assert.deepEqual(updated, {
    theme: "light",
    jiraBaseUrl: "https://acme.atlassian.net/browse/",
  });
});
