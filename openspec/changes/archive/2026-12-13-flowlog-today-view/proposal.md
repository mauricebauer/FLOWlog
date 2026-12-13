# Proposal

## Why

FLOWlog needs a first usable slice that answers the daily questions: what should I do today, and what did I complete? Without projects, tasks, and a day-based view, the rest of the planned pillars (worklog, journal) have nothing to attach to.

## What Changes

- Create a local desktop app (Deno Desktop, WebView backend, Windows only) with a clean, modern, minimal UI and keyboard shortcuts for frequent actions.
- Add projects with name, (optional) description, (optional) Jira key (e.g. `CRA`), and status Active/Archived.
- Add tasks with title, (optional) description, (optional) project, optional Jira ticket (e.g. `CRA-123`), and status Open/Done. Closing a task records `completedAt`.
- Add task occurrences that link a task to one or more calendar dates.
- Add a Today view listing open tasks scheduled for today and tasks completed today.
- Persist all data in a local SQLite database at `%APPDATA%\FLOWlog\flowlog.db` with versioned migrations.
- Provide light and dark themes using the Bürkert brand palette (primary `#7090b7`, secondary `#5e6a71`, light background `#f0f4f8`, dark background `#222526`).

Out of scope for this change: time entries (worklog), daily notes (journal), Jira synchronization, and a smart task input that selects a project from a Jira ticket. Also out of scope for this one: recurring tasks and identifying a date from the smart task input.

## Capabilities

### New Capabilities

- `projects`: creating, editing, and archiving projects, including their optional Jira key. Deleting a project should also delete its associated tasks and occurrences.
- `tasks`: creating, editing, and completing tasks; scheduling tasks onto dates via occurrences.
- `today-view`: the daily overview of open and completed tasks for a given date.
- `local-storage`: SQLite persistence at the Windows app data location and ordered, versioned migrations.
- `appearance`: light and dark themes driven by the Bürkert brand palette, with WCAG AA text contrast.

### Modified Capabilities

<!-- None: the project has no existing specs. -->

## Impact

- New Deno project with `deno.json` tasks, `deno fmt`, `deno lint`, `deno check`, `deno test --coverage`, `deno audit`, and `deno outdated`.
- New GitHub Actions workflow running the same quality gates on Linux and cross-compiling the Windows app with `deno desktop`.
- No runtime dependencies beyond Deno's built-in libraries. Data access uses plain SQL, and migrations are plain SQL files applied by the app itself. No ORM or migration tool is added.
- No UI framework: vanilla TypeScript with a small render helper.
