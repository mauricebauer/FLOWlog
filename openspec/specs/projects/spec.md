# projects Specification

## Purpose

Lets the user group work into projects, with an optional Jira key for reference, and retire finished projects without deleting their history.

## Requirements

### Requirement: Create a project
The system SHALL allow the user to create a project with a name, an optional description, an optional Jira key, and an initial status of Active. The name MUST be non-empty after removing surrounding whitespace. Two project names are duplicates when they are equal after removing surrounding whitespace and ignoring case, and the system MUST reject a project whose name duplicates another project's name. A Jira key MUST consist of 2 to 10 uppercase letters or digits, starting with a letter.

#### Scenario: Create an active project with a Jira key
- **WHEN** the user creates a project named "Customer Portal" with Jira key "CRA"
- **THEN** the system stores the project with status Active and Jira key "CRA"

#### Scenario: Duplicate names are not allowed
- **WHEN** two projects are created with the name "Customer Portal"
- **THEN** the system rejects the second project and keeps only the first one

#### Scenario: Duplicate names ignore case and surrounding spaces
- **WHEN** a project named " customer portal " is created while "Customer Portal" exists
- **THEN** the system rejects the new project

#### Scenario: Reject an empty name
- **WHEN** the user creates a project with an empty name
- **THEN** the system rejects the request and stores nothing

#### Scenario: Reject an invalid Jira key
- **WHEN** the user creates a project with Jira key "cra-1"
- **THEN** the system rejects the request and stores nothing

### Requirement: Jira key is optional reference data
A project's Jira key SHALL be optional. Several projects SHALL be allowed to have the same Jira key.

#### Scenario: Multiple projects without a Jira key
- **WHEN** two projects are created without a Jira key
- **THEN** the system stores both

#### Scenario: Projects may share a Jira key
- **WHEN** two projects are created with Jira key "CRA"
- **THEN** the system stores both as separate projects

### Requirement: Edit a project
The system SHALL allow the user to change a project's name, description, and Jira key. A rename MUST follow the same duplicate-name rule as creation. Changing a Jira key MUST NOT change the Jira tickets of existing tasks.

#### Scenario: Rename to an existing name is rejected
- **WHEN** the user renames project "Field Service" to " customer PORTAL "
- **THEN** the system rejects the rename and keeps the name "Field Service"

#### Scenario: Rename a project
- **WHEN** the user renames project "Customer Portal" to "Customer Portal v2"
- **THEN** the project's name is updated and its tasks are unchanged

#### Scenario: Change a Jira key keeps existing tickets
- **WHEN** the user changes the Jira key of project "Customer Portal" from "CRA" to "CPV" and its task "Write API spec" has ticket "CRA-123"
- **THEN** the task still has ticket "CRA-123"

### Requirement: Archive and reactivate a project
The system SHALL allow the user to archive an active project and reactivate an archived project. Archiving MUST NOT delete the project or its tasks.

#### Scenario: Archive a project
- **WHEN** the user archives an active project
- **THEN** the project status becomes Archived and its tasks remain stored

#### Scenario: Tasks of an archived project stay in the Today view
- **WHEN** an archived project has an open task with an occurrence on today's date
- **THEN** the Today view lists the task under planned tasks

#### Scenario: Reactivate a project
- **WHEN** the user reactivates an archived project
- **THEN** the project status becomes Active

### Requirement: Delete a project
The system SHALL allow the user to delete a project, including an archived one. Deleting a project MUST also delete all of its tasks and all occurrences of those tasks. The deletion MUST be atomic: either the project, its tasks, and their occurrences are all removed, or nothing is removed. Deleting a project MUST NOT change any other project, task, or occurrence.

#### Scenario: Delete a project with tasks and occurrences
- **WHEN** the user deletes project "Customer Portal" that has task "Write API spec" with occurrences on 2026-12-14 and 2026-12-15, and task "Review logs" with no occurrences
- **THEN** the project, both tasks, and both occurrences of "Write API spec" are removed

#### Scenario: Tasks without a project are kept
- **WHEN** the user deletes project "Customer Portal" while a task without a project has an occurrence on 2026-12-14
- **THEN** the task and its occurrence are unchanged

#### Scenario: Other projects are unaffected
- **WHEN** the user deletes project "Customer Portal" while project "Field Service" has tasks and occurrences
- **THEN** project "Field Service", its tasks, and their occurrences are unchanged

#### Scenario: Delete an archived project
- **WHEN** the user deletes an archived project that has tasks
- **THEN** the project and its tasks are removed

#### Scenario: Deleted tasks leave the Today view
- **WHEN** the user deletes a project that has a task completed today or scheduled for today
- **THEN** the task no longer appears in the Today view

### Requirement: Confirm project deletion
Before deleting a project, the system SHALL ask the user to confirm and SHALL state how many tasks and occurrences will be deleted. The deletion MUST proceed only after the user confirms. Cancelling MUST leave the project, its tasks, and their occurrences unchanged. The confirmation MUST be operable with the mouse and the keyboard. Escape cancels, and the Cancel action MUST have focus when the confirmation opens.

#### Scenario: Confirmation shows the impact
- **WHEN** the user starts deleting project "Customer Portal" that has 2 tasks and 3 occurrences
- **THEN** the confirmation states that 2 tasks and 3 occurrences will be deleted and the project is not yet deleted

#### Scenario: Confirm deletion
- **WHEN** the user activates the confirmation's confirm action
- **THEN** the project, its tasks, and their occurrences are deleted

#### Scenario: Cancel with Escape
- **WHEN** the confirmation is open and the user presses Escape
- **THEN** nothing is deleted and the confirmation closes

#### Scenario: Enter without moving focus cancels
- **WHEN** the confirmation opens and the user presses Enter without moving focus
- **THEN** nothing is deleted because Cancel has focus

### Requirement: List projects by status
The system SHALL list projects filtered by status, defaulting to Active projects.

#### Scenario: Default listing shows only active projects
- **WHEN** the user lists projects without a filter and both active and archived projects exist
- **THEN** only the active projects are returned
