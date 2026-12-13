# tasks Specification

## Purpose

Lets the user capture tasks, optionally within a project and optionally tied to a Jira ticket, close them when done, and schedule them onto one or more calendar dates.

## Requirements

### Requirement: Create a task
The system SHALL allow the user to create a task with a non-empty title, an optional description, an optional active project, and an initial status of Open. Existing tasks MAY keep a project that has since been archived. Every task MUST have at least one occurrence. The first occurrence is the date the user is viewing when creating the task in the Today view, and today's date otherwise. A task MAY exist without a project.

#### Scenario: Create an open task on the viewed date
- **WHEN** the user creates a task titled "Write API spec" in project "Customer Portal" while viewing 2026-12-14
- **THEN** the system stores the task with status Open, no completion time, and an occurrence on 2026-12-14

#### Scenario: Create a task without a project
- **WHEN** the user creates a task titled "Call supplier" without selecting a project
- **THEN** the system stores the task with no project, status Open, and an occurrence on today's date

#### Scenario: Archived projects are not offered for a task
- **WHEN** the user opens the project picker while creating a task
- **THEN** archived projects are not listed

#### Scenario: Reject an empty title
- **WHEN** the user creates a task with a blank title
- **THEN** the system rejects the request and stores nothing

### Requirement: Jira ticket on a task
The system SHALL accept an optional Jira ticket for a task. A ticket MUST consist of a Jira key of 2 to 10 uppercase letters or digits starting with a letter, a hyphen, and one or more digits (for example "CRA-123"). The ticket's Jira key MAY differ from the Jira key of the task's project, and a task without a project MAY have a ticket. A task without a ticket is valid.

#### Scenario: Ticket matching the project key
- **WHEN** the user sets ticket "CRA-123" on a task in a project with Jira key "CRA"
- **THEN** the system stores the ticket

#### Scenario: Ticket with a different key than the project
- **WHEN** the user sets ticket "CPV-7" on a task in a project with Jira key "CRA"
- **THEN** the system stores the ticket as "CPV-7"

#### Scenario: Ticket on a task without a project
- **WHEN** the user sets ticket "CRA-123" on a task without a project
- **THEN** the system stores the ticket

#### Scenario: Reject a malformed ticket
- **WHEN** the user sets ticket "cra-123" or "CRA123"
- **THEN** the system rejects the change and keeps the previous value

### Requirement: Complete and reopen a task
The system SHALL allow the user to complete an open task and reopen a done task. Completing a task MUST record the completion time. Reopening a task MUST clear the completion time.

#### Scenario: Complete a task
- **WHEN** the user completes an open task
- **THEN** the task status becomes Done and its completion time is recorded

#### Scenario: Reopen a task
- **WHEN** the user reopens a done task
- **THEN** the task status becomes Open and its completion time is cleared

#### Scenario: Completing an already done task
- **WHEN** the user completes a task that is already Done
- **THEN** the completion time is unchanged

### Requirement: Schedule a task onto dates
The system SHALL allow the user to link a task to one or more calendar dates. Each link is a task occurrence. A task MUST NOT have two occurrences on the same date. Removing an occurrence MUST NOT change the task while another occurrence remains. Removing a task's last occurrence MUST ask the user to confirm deleting the task, MUST state the impact, and MUST delete the task only after confirmation.

#### Scenario: Link a task to two dates
- **WHEN** the user links task "Write API spec" to 2026-12-14 and to 2026-12-15
- **THEN** the task has two occurrences

#### Scenario: Duplicate occurrence on the same date
- **WHEN** the user links a task to a date it is already linked to
- **THEN** the system keeps a single occurrence for that date

#### Scenario: Remove an occurrence while another remains
- **WHEN** the user removes the occurrence of a task on 2026-12-14 and the task also has an occurrence on 2026-12-15
- **THEN** the task remains with its occurrence on 2026-12-15

#### Scenario: Move a task to another date
- **WHEN** the user adds an occurrence on 2026-12-15 and then removes the occurrence on 2026-12-14
- **THEN** the task has only the occurrence on 2026-12-15

#### Scenario: Removing the last occurrence asks for confirmation
- **WHEN** the user removes the only occurrence of a task
- **THEN** the system states that the task will be deleted and deletes nothing until the user confirms

#### Scenario: Cancelling keeps the last occurrence
- **WHEN** the user cancels the confirmation for removing the only occurrence of a task
- **THEN** the task and its occurrence are unchanged

### Requirement: Edit a task
The system SHALL allow the user to change a task's title, description, project, and Jira ticket. Moving a task to another project, or removing its project, MUST keep its occurrences, completion state, and Jira ticket. A task MUST NOT be moved into an archived project. A task that already belongs to an archived project MAY keep it, and the project picker MUST show that project marked as archived.

#### Scenario: Move a task into an archived project
- **WHEN** the user moves a task to a project that is archived
- **THEN** the system rejects the move and the task keeps its current project

#### Scenario: Keep the archived project of a task being edited
- **WHEN** the user edits a task whose project is archived and does not change the project
- **THEN** the picker shows that project marked as archived, and the task keeps it

#### Scenario: Move a task to another project
- **WHEN** the user moves an open task with an occurrence on 2026-12-14 to another project
- **THEN** the task keeps its occurrence on 2026-12-14 and its status Open

#### Scenario: Move a task that has a Jira ticket to a project with another key
- **WHEN** the user moves a task with ticket "CPV-7" to a project with Jira key "CRA"
- **THEN** the move succeeds and the task keeps ticket "CPV-7"

#### Scenario: Remove a task's project
- **WHEN** the user removes the project from a task that has an occurrence on 2026-12-14
- **THEN** the task has no project and keeps its occurrence on 2026-12-14

### Requirement: Remove a date from the schedule dialog
The schedule dialog SHALL list each date a task is scheduled on. Each date MUST have a trash icon button with the accessible name "Remove" followed by the date. Activating it MUST remove that occurrence, subject to the confirmation rule for a task's last occurrence.

#### Scenario: Remove one of two dates
- **WHEN** the user activates the trash icon button for 2026-12-15 in the schedule dialog of a task scheduled on 2026-12-14 and 2026-12-15
- **THEN** the task remains scheduled on 2026-12-14

#### Scenario: Remove the last date
- **WHEN** the user activates the trash icon button for the only date of a task
- **THEN** the system asks for confirmation before deleting the task
