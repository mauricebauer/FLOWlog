import assert from "node:assert/strict";
import {
  parseJiraBaseUrl,
  parseJiraKey,
  parseJiraTicket,
} from "../../src/domain/jira.ts";
import { ValidationError } from "../../src/domain/errors.ts";

Deno.test("JiraKey accepts 2 to 10 uppercase letters or digits starting with a letter", () => {
  for (const key of ["CR", "CRA", "A1", "CRA2026", "ABCDEFGHIJ"]) {
    assert.equal(parseJiraKey(key), key);
  }
});

Deno.test("JiraKey rejects lowercase, wrong length, a leading digit, and other characters", () => {
  for (const key of ["", "C", "ABCDEFGHIJK", "cra", "1AB", "CR-A", " CRA"]) {
    assert.throws(() => parseJiraKey(key), ValidationError);
  }
});

Deno.test("JiraTicket accepts a Jira key, a hyphen, and digits", () => {
  assert.equal(parseJiraTicket("CRA-123"), "CRA-123");
  assert.equal(parseJiraTicket("CPV-7"), "CPV-7");
});

Deno.test("JiraBaseUrl accepts an https address and stores it with a trailing slash", () => {
  assert.equal(
    parseJiraBaseUrl("https://acme.atlassian.net/browse"),
    "https://acme.atlassian.net/browse/",
  );
  assert.equal(
    parseJiraBaseUrl("https://acme.atlassian.net/browse/"),
    "https://acme.atlassian.net/browse/",
  );
});

Deno.test("JiraBaseUrl rejects non-https addresses, addresses without a scheme, and query strings", () => {
  for (
    const url of [
      "http://acme.atlassian.net/browse/",
      "acme.atlassian.net/browse/",
      "https://acme.atlassian.net/browse/?ticket=1",
    ]
  ) {
    assert.throws(() => parseJiraBaseUrl(url), ValidationError);
  }
});

Deno.test("JiraTicket rejects lowercase keys, missing hyphen, missing or non-numeric digits", () => {
  for (
    const ticket of ["cra-123", "CRA123", "CRA-", "CRA-12a", "1AB-1", "C-1"]
  ) {
    assert.throws(() => parseJiraTicket(ticket), ValidationError);
  }
});
