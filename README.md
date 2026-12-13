# FLOWlog

FLOWlog is a local-first Windows desktop app for planning and tracking daily
work. It is built with Deno Desktop (WebView backend) and stores all data in a
local SQLite database. Every feature works offline.

## Requirements

- Windows 10 or later with WebView2
- Deno 2.9 or later

## Quality commands

Run these from the repository root. They are the same gates that run in
`.github/workflows/quality.yml`.

| Command                 | Purpose                                                          |
| ----------------------- | ---------------------------------------------------------------- |
| `deno task fmt --check` | Fail if any file is not formatted                                |
| `deno task lint`        | Run the linter                                                   |
| `deno task check`       | Type-check the source and tests                                  |
| `deno task test`        | Run the test suite                                               |
| `deno task coverage`    | Run the tests with coverage and enforce the line threshold (80%) |
| `deno task audit`       | Check dependencies for known vulnerabilities                     |
| `deno task outdated`    | List outdated dependencies                                       |
| `deno task build`       | Build the Windows app into `dist/`                               |

Use `deno task fmt` without `--check` to format the code.

## Run the app

- `deno task dev` builds the browser UI and starts the server at
  http://localhost:8000, so you can open the app in a browser.
- `deno task build` writes the Windows app to `dist/FLOWlog/`. Start it with
  `dist\FLOWlog\FLOWlog.exe`.
- The database is stored at `%APPDATA%\FLOWlog\flowlog.db` and is created on
  first launch.

## TDD workflow

Features are built test-first, in three steps per group:

1. **Red:** write a failing test that describes the behavior and confirm it
   fails for the right reason.
2. **Green:** write the simplest implementation that makes the test pass.
3. **Refactor:** clean up the code while keeping the tests green.

Domain and use-case tests are pure and use in-memory fakes. Repository tests run
against an in-memory SQLite database with the real migrations.

## Keyboard shortcuts

Shortcuts cover frequent actions only. Every action is also available with the
mouse.

| Key      | Action                                                           |
| -------- | ---------------------------------------------------------------- |
| `n`      | Open the New task form. Works only when no text field has focus. |
| `Enter`  | Submit the open form, when the focus is in a single-line field.  |
| `Escape` | Cancel the open form or dialog.                                  |
| `Space`  | Complete or reopen the focused task checkbox.                    |

Confirmation dialogs focus Cancel when they open, so `Enter` cancels unless you
move the focus to the confirm button first.

## Database migrations

The schema changes only through numbered SQL files in
`src/infrastructure/migrations/`:

1. Name each file `NNNN_<name>.sql`, for example `0002_add_task_notes.sql`. Use
   four digits, then lowercase letters, digits, and underscores in `<name>`.
   Files that do not match this pattern are ignored.
2. Give the new file the next number. Never edit a migration that has already
   been applied to a database.
3. At startup the app applies every migration above the database's current
   `user_version`, in ascending order. Each migration runs in its own
   transaction together with its `PRAGMA user_version` update, so a failed
   migration is rolled back and the app does not start.
4. Do not put `PRAGMA foreign_keys` in a migration. The app turns it on for
   every connection before migrating, and SQLite ignores it inside a
   transaction.
