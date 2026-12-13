# Design

## Context

FLOWlog keeps all data in one local SQLite database, with numbered migrations applied at startup (see [local-storage spec](./specs/local-storage/spec.md)). The UI is vanilla HTML, CSS, and TypeScript served by `Deno.serve()`, and talks to the Deno side only through JSON endpoints in [api.ts](../../../src/presentation/api.ts). The theme is currently stored in `localStorage` and the header holds a "Dark mode" button ([app.ts](../../../src/presentation/web/app.ts), [index.html](../../../src/presentation/web/index.html)). Migrations are loaded and applied in [migrations.ts](../../../src/infrastructure/migrations.ts), which today silently accepts a database whose version is higher than the latest migration. The desktop build allows only `--allow-env --allow-read --allow-write` ([deno.json](../../../deno.json)). See [proposal.md](./proposal.md) for motivation.

## Goals / Non-Goals

**Goals:**
- One settings store in the database, usable by the next changes (date format, backup).
- Settings are validated in the domain layer and saved as each change is made.
- Jira tickets open in the default browser without letting the webview navigate to arbitrary URLs.
- Refuse databases from a newer app version before any change is made.

**Non-Goals:**
- Date format and backup/restore (later changes).
- Keyboard shortcuts for settings.
- Syncing settings between devices.

## Decisions

**Settings table as key/value rows.** A new migration `0002` creates `settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`. Each setting is one row, so a later setting needs no schema change, and a partial update touches only the changed key.
- Alternative: typed columns in a single-row table. Rejected: every new setting would need a migration.
- Alternative: one JSON document. Rejected: per-key validation and partial updates become harder.

**Settings domain and use cases.** Validation lives in the domain: a new `parseJiraBaseUrl` in [jira.ts](../../../src/domain/jira.ts) and a theme type that accepts only `light` or `dark`. A `SettingsUseCases` in the application layer reads and updates settings through a `SettingsRepository` port in [ports.ts](../../../src/application/ports.ts). The SQLite implementation sits next to the other repositories in [sqlite_repositories.ts](../../../src/infrastructure/sqlite_repositories.ts).
- An absent theme row means "follow the operating system". The System choice deletes the row; Light and Dark write `light` or `dark`.

**HTTP shape.** `GET /api/settings` returns `{ theme, jiraBaseUrl }`. `PATCH /api/settings` accepts a partial body. Each field is saved on its own, so an invalid Jira address does not block the theme.

**Opening a ticket server-side.** The client sends the ticket key to `POST /api/jira/open`. The Deno side builds the URL from the stored base address and the validated ticket, and opens it. The webview never supplies a URL.
- The rendered ticket is a `<button>` carrying only the ticket key in a `data-ticket` attribute. The full URL is never rendered. Its click handler calls the endpoint, so the webview never navigates.
- The browser is started with `Deno.command` and an argument array, with no shell, so URL text is never parsed by a shell. The command is `rundll32.exe url.dll,FileProtocolHandler <url>`.
- Alternatives: `cmd /c start <url>` (shell quoting breaks on `&`), `explorer.exe <url>` (less predictable), and the webview's own `target="_blank"` (unverified; it may open a second app window). The rundll32 choice is pending the spike below.
- Permission: add `--allow-run=rundll32.exe` to the `build` and `dev` tasks in [deno.json](../../../deno.json). This is narrower than `--allow-run` with no argument.

**Settings dialog.** It reuses the existing `<dialog>` and `dialog-form` pattern, and is added to the topmost-dialog stack in [app.ts](../../../src/presentation/web/app.ts) so Escape closes it. The gear button uses an inline SVG with `aria-label="Settings"`. The Dark mode header button is removed.
- The Jira field saves on `change` (blur or Enter), not on each keystroke, so partial addresses are never sent.
- On a failed save the control reverts to its last saved value and an error names the setting.

**Theme carry-over.** On first load, if the server has no theme and `localStorage` has `flowlog.theme`, the app saves that value once and removes the key. This keeps existing users' choice.

**Newer database versions.** `migrate()` compares `PRAGMA user_version` with the highest migration version. If the database is higher, it throws a `MigrationError` before any statement runs. In [main.ts](../../../src/main.ts), a native `alert()` tells the user to update FLOWlog, then the process exits, because a top-level throw is only reported as an uncaught desktop error and would not show the message.

**Spike before implementation.** The first task checks that the chosen browser-open command opens `https://` URLs in the default browser from a compiled `deno desktop` build, and that `--allow-run=rundll32.exe` is enough at runtime. If the spike fails, the design is updated before tasks continue.

## Risks / Trade-offs

- **Theme flash at startup.** The theme arrives from the server after the page loads, so a user who chose the opposite of their OS theme may see a brief flash. → Hide the page body until settings load. The CSS already follows the OS setting before that.
- **Browser command may not open the default browser on every Windows setup.** → Spike first; `explorer.exe` is the fallback.
- **A newer database is refused by an older build, and the app exits.** Users who go back to an older build cannot open their data. → This is the intended behavior. Backup, in a later change, is the recovery path.
- **The alert appears before the window.** → Verified manually on Windows, as the project's Windows runtime checks are manual tasks.
- **Permission widened for the desktop build.** → Limited to `rundll32.exe`, and mentioned in the proposal's Impact.
