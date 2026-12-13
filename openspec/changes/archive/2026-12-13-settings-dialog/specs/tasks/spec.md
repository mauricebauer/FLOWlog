# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Remove a date from the schedule dialog
The schedule dialog SHALL list each date a task is scheduled on. Each date MUST have a trash icon button with the accessible name "Remove" followed by the date. Activating it MUST remove that occurrence, subject to the confirmation rule for a task's last occurrence.

#### Scenario: Remove one of two dates
- **WHEN** the user activates the trash icon button for 2026-12-15 in the schedule dialog of a task scheduled on 2026-12-14 and 2026-12-15
- **THEN** the task remains scheduled on 2026-12-14

#### Scenario: Remove the last date
- **WHEN** the user activates the trash icon button for the only date of a task
- **THEN** the system asks for confirmation before deleting the task
