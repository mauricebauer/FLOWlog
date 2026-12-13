# Tasks

## 1. Project scaffold and quality gates

- [x] 1.1 Create `deno.json` with tasks `fmt`, `lint`, `check`, `test`, `audit`, `outdated`, and `build`; verify `deno task fmt -- --check` and `deno task lint` run on an empty source tree
- [x] 1.2 Add a coverage script that runs `deno test --coverage` and fails below a configured line threshold; verify it fails with a deliberately low threshold and passes with a lower one
- [x] 1.3 Add `.github/workflows/quality.yml` running fmt check, lint, check, test with coverage, audit, and outdated on `ubuntu-latest`, then cross-compile the Windows app with `deno desktop --target x86_64-pc-windows-msvc` and upload it as an artifact; verify the workflow YAML parses, every step command succeeds locally, and the artifact contains the Windows launcher and `denort.dll`
- [x] 1.4 Document the local quality commands and the TDD workflow in `README.md`; verify each documented command runs as written

## 2. Platform spike

- [x] 2.1 Build a minimal `deno desktop` app that opens a WebView window and creates a SQLite file under `%APPDATA%\FLOWlog\` using `node:sqlite`; verify the file exists after launch and the window renders
- [x] 2.2 Run a plain SQL query and the migration runner (applying `0001` in a transaction, with `PRAGMA foreign_keys` enabled) from the same build; verify both succeed inside the compiled binary
- [x] 2.3 Record the spike outcome (chosen persistence approach, any blockers) in `design.md` under Decisions; verify the section reflects the result before continuing

## 3. Domain model (TDD)

- [x] 3.1 Red: write failing tests for `JiraKey` (2–10 uppercase letters or digits, starts with a letter) and `JiraTicket` (matches `<key>-<digits>`); verify they fail for the right reason
- [x] 3.2 Green: implement `JiraKey` and `JiraTicket` value objects; verify the tests from 3.1 pass
- [x] 3.3 Red: write failing tests for `CalendarDate` (`YYYY-MM-DD`, rejects invalid dates) and for the `Project` entity (non-empty name, Active/Archived transitions, reactivation, identifier assigned on creation and unchanged by rename or Jira key change); verify they fail
- [x] 3.4 Green: implement `CalendarDate` and `Project`; verify the tests from 3.3 pass
- [x] 3.5 Red: write failing tests for `Task` (non-empty title, Open/Done, `complete` sets `completedAt`, `reopen` clears it, completing twice keeps the time, a task may have no project, creation requires one occurrence, a ticket is validated by format but need not match the project key, moving a ticketed task keeps its ticket, identifier unchanged by edits); verify they fail
- [x] 3.6 Green: implement `Task` and `TaskOccurrence` (unique per task and date, at least one occurrence per task, removing the last occurrence only through confirmed task deletion); verify the tests from 3.5 pass
- [x] 3.7 Refactor the domain layer for shared validation and error types, with no Deno or SQLite imports; verify all domain tests pass and `deno lint` reports no issues

## 4. Application use cases (TDD)

- [x] 4.1 Define repository ports (`ProjectRepository`, `TaskRepository`, `OccurrenceRepository`) and an in-memory fake for tests; verify the port types compile with `deno check`
- [x] 4.2 Red: write failing tests for project use cases (create assigns an identifier, duplicate names rejected case-insensitively after trimming, rename to a duplicate rejected, shared Jira keys allowed, edit keeps existing tickets, archive and reactivate, list defaults to active, delete removes its tasks and occurrences and leaves other projects unchanged); verify they fail
- [x] 4.3 Green: implement the project use cases; verify the tests from 4.2 pass
- [x] 4.4 Red: write failing tests for task use cases (create with or without an active project and one initial occurrence, moving into an archived project rejected, complete and reopen, link and unlink occurrences without duplicates, removing the last occurrence asks to delete the task, move a task keeping its status); verify they fail
- [x] 4.5 Green: implement the task use cases; verify the tests from 4.4 pass
- [x] 4.6 Red: write failing tests for the Today query (planned tasks are open tasks with an occurrence on exactly the date, regardless of project status, with no carry-over; completed tasks by local completion date, including tasks of archived projects); verify they fail
- [x] 4.7 Green: implement the Today query; verify the tests from 4.6 pass
- [x] 4.8 Refactor use cases and ports, keeping the test suite green; verify `deno test --coverage` meets the threshold for the application layer

## 5. Local storage (TDD)

- [x] 5.1 Red: write failing tests for the migration runner (applies pending migrations in order, records `user_version`, skips when current, leaves the database at the previous version when a migration fails); verify they fail against an in-memory database
- [x] 5.2 Green: implement the migration runner (applies `NNNN_<name>.sql` files in order, each in its own transaction with `PRAGMA user_version`) and migration `0001` creating the schema for projects, tasks, and occurrences; enable `PRAGMA foreign_keys` on every connection; verify the tests from 5.1 pass
- [x] 5.3 Red: write failing repository tests against an in-memory SQLite database running the real migrations (project CRUD and duplicate name rejection, project delete cascading to tasks and occurrences in one transaction, task CRUD and completion with and without a project, occurrence uniqueness per date, Today query); verify they fail
- [x] 5.4 Green: implement the SQLite repositories with plain SQL and prepared statements behind the ports from 4.1; verify the tests from 5.3 pass
- [x] 5.5 Implement path resolution for `%APPDATA%\FLOWlog\flowlog.db` with folder creation on first launch; verify with a test that uses a temporary `APPDATA` directory
- [x] 5.6 Document the migration workflow (adding `0002+` as numbered SQL files applied at startup) in `README.md`; verify the documented steps match the migration files

## 6. HTTP presentation (TDD)

- [x] 6.1 Red: write failing tests for JSON routes (`POST` and `GET` for projects, tasks, occurrences, and `GET /api/today?date=`), covering status codes for validation errors and conflicts; verify they fail
- [x] 6.2 Green: implement the route handler on `Deno.serve()` that delegates to the use cases; verify the tests from 6.1 pass
- [x] 6.3 Refactor the route layer into a single error-to-response mapping; verify all route tests still pass

## 7. Web UI (clean, themed, with shortcuts for frequent actions)

- [x] 7.1 Red: write tests for the shortcut mapping (`n` opens the creation form only when no input is focused; Enter and Escape submit and cancel open forms and dialogs) against the pure key-to-action mapping; verify they fail
- [x] 7.2 Green: implement the key-to-action mapping and the Today view render helper in vanilla TypeScript; verify the tests from 7.1 pass
- [x] 7.3 Implement the project and task forms (task project selector is optional) with Enter to submit and Escape to cancel, and the project and last-occurrence delete confirmations (counts of tasks and occurrences, Cancel focused by default, Escape cancels); verify by running the app that a task can be created, completed, and a project deleted with the mouse
- [x] 7.4 Implement light and dark CSS custom properties from the palette, follow `prefers-color-scheme` on first launch, and persist the user's choice; verify both themes meet the contrast requirements in the appearance spec
- [x] 7.5 Document the shortcuts in `README.md`; verify each listed shortcut works in the running app

## 8. Desktop shell

- [x] 8.1 Wire the entrypoint to start the database, run migrations, serve the API and UI, and open the `deno desktop` window; verify the app starts and shows the Today view
- [x] 8.2 Add the `build` task producing the Windows executable with `deno desktop --target x86_64-pc-windows-msvc`; verify `deno task build` creates the output directory, and verify manually on Windows that it launches
- [x] 8.3 Add `desktop` configuration to `deno.json` selecting the `webview` backend; verify the build uses that backend

## 9. Integration checks

- [x] 9.1 Verify the end-to-end flow: create a project with Jira key, create a ticketed task, schedule it for today and tomorrow, complete it from the Today view, and confirm it appears under completed tasks after a restart
- [x] 9.2 Verify the offline requirement by launching the built app with network access disabled and repeating 9.1
- [x] 9.3 Verify the full quality gate passes locally and in the GitHub Actions workflow, and that the Windows artifact built on Linux launches on a Windows machine

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result and sync the `projects`, `tasks`, `today-view`, `local-storage`, and `appearance` specs to the main specs.
