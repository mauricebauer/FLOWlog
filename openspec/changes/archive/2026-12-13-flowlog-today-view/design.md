# Design

## Context

FLOWlog is a greenfield Deno Desktop app for Windows. The user's stated constraints are: local-first and offline capable, a single local SQLite database, minimal and trusted dependencies, strict TDD, clean architecture with separated modules, and a clean, modern UI. The product motivation is in [proposal.md](./proposal.md).

## Goals / Non-Goals

**Goals:**
- Business rules (projects, tasks, occurrences, the Today view) are testable without a window, a database, or the network.
- The UI and persistence can be replaced without touching domain rules.
- A clean, modern UI matters more than full keyboard coverage. Keyboard shortcuts are added only for frequent actions.
- Every feature is built test-first, and the same quality gates run locally and in CI.

**Non-Goals:**
- Time entries, daily notes, Jira synchronization, and the smart task input that selects a project from a Jira ticket (later changes).
- Multi-user support, cloud sync, or cross-platform builds.

## Decisions

### Layering

```
 presentation (HTTP routes + static web UI, shortcut handling)
        |
        v
 application (use cases, ports as interfaces)
        |
        v
 domain (entities, value objects, invariants)  <--  infrastructure (SQLite repositories, migrations, paths)
```

- The domain has no imports from Deno APIs, SQLite, or HTTP. Infrastructure implements the ports defined by the application layer.
- The UI talks to the Deno side through JSON endpoints served by `Deno.serve()`. Alternative considered: `bindings.<name>()`. Rejected because JSON endpoints can be exercised with plain `fetch` in tests and don't depend on the WebView.

### Runtime and backend
- `deno desktop` with the `webview` backend (WebView2 on Windows). Alternative: `cef`, which provides DevTools but adds about 150 MB. Rejected for a Windows-only app; it can be switched later because backends are interchangeable for this app.

### Persistence
- Database file at `%APPDATA%\FLOWlog\flowlog.db`, created on first launch.
- Use plain SQL with the built-in `node:sqlite` module for all reads and writes. Each repository uses prepared statements and one typed row-mapping function. The project has no runtime dependencies. Alternatives considered:
  - `drizzle-orm` with its `node-sqlite` driver: rejected. It would be the only runtime dependency, its `drizzle-kit` tooling runs on Node, its migrator records versions in its own table instead of `user_version`, and its migrator inside a `deno desktop` bundle is unverified.
  - Kysely with a `node:sqlite` dialect: rejected. It gives a typed query builder, but the SQLite dialect is a community package, not part of Kysely.
  - `@db/sqlite` (Deno-native): rejected. It downloads and caches its native library at runtime, which conflicts with offline use and packaging.
  - Prisma and external migration CLIs (for example dbmate): rejected. Code generation or an extra binary is out of proportion for four tables.
- Migrations are numbered SQL files (`NNNN_<name>.sql`) in `src/infrastructure/migrations/`, committed to the repo and applied in ascending order at startup. Each file runs in its own transaction together with `PRAGMA user_version = N`, so a failed migration rolls back and leaves the version unchanged. No migration tool is used.
- `PRAGMA foreign_keys = ON` is set on every connection, outside any transaction, because the project delete cascade depends on it.

### Spike outcome
- Verified in a compiled `deno desktop` webview build for Windows (`--target x86_64-pc-windows-msvc`): the window renders, `node:sqlite` creates the database under `%APPDATA%\FLOWlog\`, a plain SQL query runs, and a `0001` schema applied in `BEGIN`/`COMMIT` sets `PRAGMA user_version` with `PRAGMA foreign_keys = ON` active. `node:sqlite` stays the persistence approach; the `@db/sqlite` fallback is not needed.
- Compiled apps only receive the permissions given at compile time. Without `--allow-env --allow-read --allow-write` the app fails with `NotCapable`, so the build task must pass these flags.
- `deno desktop` writes a folder `<name>.exe\` containing the launcher `<name>.exe.exe` and the runtime `<name>.exe.dll`. No `denort.dll` is produced.
- No blockers. A runtime error in the compiled app is reported as an uncaught desktop error, and the launcher still exits with code 0.

### Domain rules
- Every project, task, and occurrence has an application-generated primary key: `crypto.randomUUID()`, stored as `TEXT`. Jira keys and tickets are optional attributes and never identify records. Jira key uniqueness is not enforced, so projects may share a key. Project names are unique.
- Project names are unique after trimming surrounding whitespace and ignoring case. Renames follow the same rule.
- A task's project is optional (nullable foreign key). A task without a project is valid. Tasks can be created or moved only into active projects; an existing task may keep a project that was archived later.
- A task's Jira ticket is optional. When present, it matches `<JiraKey>-<digits>`, where the Jira key follows the same rule as a project's key. The ticket key does not have to equal the task's project key; it is stored unchanged so the later smart input can select a project from it. Changing a project's Jira key does not change existing tickets.
- `CalendarDate` is a `YYYY-MM-DD` string in the user's local time zone. The "today" boundary uses local time.
- `Task.status` is `open` or `done`. Completing a task sets `completedAt`. Reopening clears it. Status and `completedAt` are always consistent, which lets "completed today" be answered from `completedAt`.
- A `TaskOccurrence` is unique per `(taskId, date)`. Every task has one or more occurrences. Creating a task from the Today view sets its first occurrence to the viewed date; otherwise it is today's date. Removing the last occurrence deletes the task, after confirmation.
- Project status does not affect the Today view. Tasks of archived projects appear there like any other task; archiving only hides the project from the default project list. All tasks remain in storage.

### Today view
- Open tasks with an occurrence on exactly the selected date, plus tasks whose `completedAt` falls on that date. No carry-over: unfinished tasks stay on their scheduled dates until moved.
- Completion, date navigation, and task creation are visible UI controls. Shortcuts accelerate frequent actions only: `n` creates a task, and Enter and Escape submit and cancel forms and dialogs.

### Theming
- Colors are CSS custom properties from the Bürkert palette (sourced from the brand stylesheet). Light: background `#f0f4f8`, surface `#ffffff`, body text `#222526`, secondary text `#5e6a71`, primary `#7090b7` used as a fill with `#222526` text (4.7:1). Primary as text on the light background is 3.0:1 and fails WCAG AA, so emphasis text uses `#516885` (5.2:1).
- The default follows `prefers-color-scheme`. A visible control toggles it, and the choice is stored locally.
- Dark palette: background `#222526`, surface `#333333`, body text `#f0f4f8`, secondary text and outlines `#b8c7db`, primary `#7090b7` fill with `#222526` text.

### UI
- Vanilla TypeScript with a small render helper, no UI framework. Reason: a few views don't justify a build step or extra dependencies. To be revisited when the timer UI arrives.

### Testing and quality
- Domain and use-case tests are pure and use in-memory fake repositories.
- Repository tests run against an in-memory SQLite database with the real migrations.
- Quality gates: `deno fmt --check`, `deno lint`, `deno check`, `deno test --coverage`, `deno audit`, and `deno outdated`, run locally and in a GitHub Actions workflow on `ubuntu-latest`. The same workflow cross-compiles the Windows app with `deno desktop --target x86_64-pc-windows-msvc`, so no Windows runner is needed for packaging.
- The Linux build cannot exercise the Windows runtime. Launch checks and `%APPDATA%` behavior are verified manually on Windows. Windows executables are unsigned until signed externally with `signtool`.
- `deno test --coverage` has no built-in threshold, so a small script reads `deno coverage` output and fails below the configured line threshold.

## Risks / Trade-offs

- `node:sqlite` is still a release candidate upstream. → Spike it inside a `deno desktop` build before implementing repositories. If the spike fails, `@db/sqlite` is the next candidate, but choosing it requires a design update because of its runtime native-library download.
- Plain SQL is not checked at compile time, so a typo in a query surfaces at runtime. → Repository tests run against an in-memory database with the real migrations, and each repository maps rows through one typed function.
- `deno audit` covers only npm dependencies, and there are none at runtime. → Keep it that way. A new dependency needs a task that justifies it and names the rejected alternative, as `config.yaml` requires.
- WebView2 rendering can differ across Windows versions. → Use only broadly supported CSS and test on the current Windows version.
- No DevTools with the WebView backend. → Debug through the Deno-side tests and the JSON endpoints; switch to `cef` if this proves too limiting.

## Migration Plan

- New application, so there is no data to migrate. Migration 0001 creates the initial schema.
- Rollback: the app is installed per build; downgrading is not supported. Schema changes after 0001 are additive migrations.
