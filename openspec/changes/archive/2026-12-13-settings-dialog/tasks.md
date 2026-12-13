# Tasks

## 1. Spike: open a ticket in the default browser

- [x] 1.1 Build a minimal `deno desktop` app with a link to `https://example.com`, run it with `--allow-run=rundll32.exe`, and verify the link's URL opens in the Windows default browser through `Deno.command("rundll32.exe", ["url.dll,FileProtocolHandler", url])`. If it does not, try `explorer.exe <url>` and update the design's browser decision before continuing.

## 2. Settings domain and storage

- [x] 2.1 Red: add tests to [jira_test.ts](../../../tests/domain/jira_test.ts) for `parseJiraBaseUrl` that accept `https://acme.atlassian.net/browse` and store it with a trailing slash, and reject `http://acme.atlassian.net/browse/` and `acme.atlassian.net/browse/`; verify `deno test tests/domain/jira_test.ts` fails on the missing function.
- [x] 2.2 Green: implement `parseJiraBaseUrl` in [jira.ts](../../../src/domain/jira.ts) and the theme type (`light` or `dark`) in a new `src/domain/settings.ts`; verify `deno test tests/domain/jira_test.ts` passes.
- [x] 2.3 Red: add a test to [migrations_test.ts](../../../tests/infrastructure/migrations_test.ts) that a database at version 4 with migrations up to 3 throws `MigrationError` and keeps `user_version` at 4; verify it fails with the current silent acceptance.
- [x] 2.4 Green: make `migrate()` in [migrations.ts](../../../src/infrastructure/migrations.ts) throw `MigrationError` when the database version is higher than the latest migration, before any statement runs; verify the test from 2.3 passes.
- [x] 2.5 Green: add `src/infrastructure/migrations/0002_settings.sql` creating `settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`; verify a test in [migrations_test.ts](../../../tests/infrastructure/migrations_test.ts) shows version 2 is recorded on a fresh database and the table exists.
- [x] 2.6 Red→Green: add `SettingsRepository` to [ports.ts](../../../src/application/ports.ts) and a `SqliteSettingsRepository` in [sqlite_repositories.ts](../../../src/infrastructure/sqlite_repositories.ts); add cases to [sqlite_repositories_test.ts](../../../tests/infrastructure/sqlite_repositories_test.ts) for set, get, overwrite, and clear; verify they pass.
- [x] 2.7 Red→Green: add `SettingsUseCases` in `src/application/settings_use_cases.ts` with get and partial update, and a test file `tests/application/settings_use_cases_test.ts` using the in-memory repository in [in_memory.ts](../../../tests/support/in_memory.ts). Cases: an invalid Jira address leaves the previous value and the theme unchanged; a cleared address removes the setting; an absent theme reads as "follow the system". Verify with `deno test tests/application`.
- [x] 2.8 Refactor: remove duplication between the settings and project parsers, then verify `deno test` passes for the domain, application, and infrastructure folders.

- Propose a Git commit for group 2 once its tests pass. Do not commit without approval.

## 3. Settings and ticket endpoints

- [x] 3.1 Red: add cases to [api_test.ts](../../../tests/presentation/api_test.ts) for `GET /api/settings` returning `{ theme, jiraBaseUrl }`, `PATCH /api/settings` with `{ "jiraBaseUrl": "http://acme.atlassian.net/browse/" }` returning 400 and keeping the previous address, and a valid `PATCH` persisting across a new API instance; verify they fail.
- [x] 3.2 Green: add the settings routes to [api.ts](../../../src/presentation/api.ts) and wire `SettingsUseCases` in [main.ts](../../../src/main.ts); verify the cases from 3.1 pass.
- [x] 3.3 Red: add cases for `POST /api/jira/open` with `{ "ticket": "CRA-123" }` that call a fake opener with `https://acme.atlassian.net/browse/CRA-123`, return 409 when no base address is set, and return 400 for a malformed ticket; verify they fail.
- [x] 3.4 Green: add a `TicketOpener` port and a Windows implementation using `Deno.command("rundll32.exe", ["url.dll,FileProtocolHandler", url])` in `src/infrastructure/`; wire it in [main.ts](../../../src/main.ts); verify the cases from 3.3 pass with the fake opener.
- [x] 3.5 Refactor: confirm the URL is built only on the Deno side and that no route accepts a URL from the client; verify `deno test tests/presentation` passes.

- Propose a Git commit for group 3 once its tests pass.

## 4. Settings dialog and Jira links in the UI

- [x] 4.1 Red: add cases to [render_test.ts](../../../tests/presentation/render_test.ts) that a task with ticket `CRA-123` renders as a `<button>` with `data-ticket="CRA-123"` and no URL when a base address is given, renders a non-interactive tag with no button when none is given, and renders the project chip as a non-interactive tag; verify they fail.
- [x] 4.2 Green: update `renderTaskRow` in [render.ts](../../../src/presentation/web/render.ts) to match 4.1; verify `deno test tests/presentation/render_test.ts` passes.
- [x] 4.3 Green: in [index.html](../../../src/presentation/web/index.html), replace the header "Dark mode" button with a gear button (`aria-label="Settings"`, inline SVG) and add a settings dialog with a theme choice (light, dark, system) and a Jira base address field; in [app.ts](../../../src/presentation/web/app.ts), load settings before first render, save each theme change at once, save the Jira field on `change`, revert the control and show an error naming the setting on failure, and add the dialog to the topmost-dialog stack; verify manually with `deno task dev` in a browser that the gear opens the dialog, Escape closes it, and the theme persists after a reload.
- [x] 4.4 Green: in [app.ts](../../../src/presentation/web/app.ts), handle a click on a ticket link by calling `POST /api/jira/open` and preventing navigation; on failure show a status error that names the ticket; verify in the browser that clicking a ticket opens the browser and the app stays on the Today view.
- [x] 4.5 Green: carry over the theme from `localStorage` key `flowlog.theme` once, when the server has no theme, then remove the key; hide the page body until settings have loaded; verify in the browser with a seeded `localStorage` value that the theme is kept and the key is removed.
- [x] 4.6 Refactor: remove the old header toggle code and `localStorage` access that are no longer used in [app.ts](../../../src/presentation/web/app.ts) and [styles.css](../../../src/presentation/web/styles.css); verify `deno lint` and `deno fmt --check` pass.
- [x] 4.7 Document in [README.md](../../../README.md) how to set the Jira base address and where the theme is chosen; verify the README matches the settings dialog labels.

- Propose a Git commit for group 4 once its tests pass and the browser checks succeed.

## 5. Build permissions and integration checks

- [x] 5.1 Add `--allow-run=rundll32.exe` to the `dev` and `build` tasks in [deno.json](../../../deno.json); verify `deno task build` runs and the compiled output reports the permission.
- [x] 5.2 Verify on Windows, from the compiled app: opening a database from a newer version shows the native update alert and the app exits without changing the file; the theme and Jira address survive a restart; clicking a ticket opens the default browser.
- [x] 5.3 Verify the quality gates: `deno fmt --check`, `deno lint`, `deno check src scripts`, and `deno task coverage` all pass.

## Workflow follow-up

- Archive the change after the Windows checks in 5.2 pass.
