# Proposal

## Why

Preferences such as the theme and the Jira base address have no home in the app. The theme is switched from a header button, and Jira tickets are shown as plain text, so the user cannot open them. A settings dialog, opened from a gear icon, gives these preferences one place, stores them with the rest of the user's data, and lets tickets open in the browser.

## What Changes

- Add a gear icon at the top right of the header that opens a settings dialog.
- Move the light and dark theme choice into the settings dialog. The separate Dark mode button in the header is removed. **BREAKING** for the header layout only; the theme behavior is unchanged.
- Store the theme choice and the Jira base address in the app database instead of browser storage. Existing users keep the theme they see today only if it can be carried over; otherwise the first-launch rule applies.
- Add a Jira base address setting. The user enters the full prefix, for example `https://acme.atlassian.net/browse/`, and the ticket key is appended to it.
- Show a task's Jira ticket as a clickable button when a base address is set. Clicking it opens the ticket in the default browser. Without a base address the ticket is a read-only tag.
- Refuse to open a database that was written by a newer version of FLOWlog, and show an error instead.
- Open a task's edit dialog from its title. The checkbox only completes or reopens the task.
- Show the Schedule control as a calendar icon, the Remove from day control as a red minus icon, and the schedule dialog's remove control as a trash icon.

Out of scope for this change:
- Date format settings (a later change).
- Backup and restore of the database (a later change).
- Opening a project's Jira key, which is reference data and not a ticket.
- Keyboard shortcuts for the settings dialog.

## Capabilities

### New Capabilities
- `settings`: a settings dialog opened from a gear icon, holding the user's preferences and saving each change as it is made.
- `jira-ticket-links`: turning a task's Jira ticket into a link that opens the ticket in the default browser, using the base address from settings.

### Modified Capabilities
- `appearance`: the theme is chosen in the settings dialog and persists in the app database rather than in browser storage.
- `local-storage`: the app refuses to open a database written by a newer version of FLOWlog.
- `today-view`: the checkbox no longer opens the task, the task title opens an edit dialog, and the Today controls are icon buttons.
- `tasks`: a task can be edited from the Today view, the schedule dialog removes dates with a trash icon, and a task's own archived project is kept and shown as archived.

## Impact

- Presentation: header layout, a new settings dialog, and task ticket rendering in the Today view.
- Application: reading and writing settings.
- Infrastructure: a new numbered migration for settings, and a check in the migration step for newer database versions.
- Build: the desktop build must allow the app to start the default browser. This is a new runtime permission and will be recorded in the design.
- Tests: domain, application, and presentation tests for the new behavior.
