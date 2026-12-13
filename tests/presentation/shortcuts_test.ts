import assert from "node:assert/strict";
import { keyToAction } from "../../src/presentation/web/shortcuts.ts";

Deno.test("n opens the task form when no text field has focus", () => {
  assert.equal(
    keyToAction({ key: "n", focus: "other", dialogOpen: false }),
    "new-task",
  );
});

Deno.test("n is typed, not a shortcut, while a text field has focus", () => {
  assert.equal(
    keyToAction({ key: "n", focus: "text-input", dialogOpen: false }),
    "none",
  );
  assert.equal(
    keyToAction({ key: "n", focus: "multiline-input", dialogOpen: false }),
    "none",
  );
});

Deno.test("n does nothing with a modifier key or while a dialog is open", () => {
  assert.equal(
    keyToAction({ key: "n", focus: "other", dialogOpen: false, ctrlKey: true }),
    "none",
  );
  assert.equal(
    keyToAction({ key: "n", focus: "other", dialogOpen: true }),
    "none",
  );
});

Deno.test("Escape cancels an open dialog and does nothing otherwise", () => {
  assert.equal(
    keyToAction({ key: "Escape", focus: "other", dialogOpen: true }),
    "cancel",
  );
  assert.equal(
    keyToAction({ key: "Escape", focus: "other", dialogOpen: false }),
    "none",
  );
});

Deno.test("Enter submits only from a single-line field inside an open dialog", () => {
  assert.equal(
    keyToAction({ key: "Enter", focus: "text-input", dialogOpen: true }),
    "submit",
  );
  assert.equal(
    keyToAction({ key: "Enter", focus: "multiline-input", dialogOpen: true }),
    "none",
  );
  assert.equal(
    keyToAction({ key: "Enter", focus: "text-input", dialogOpen: false }),
    "none",
  );
});
