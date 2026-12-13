# today-view Specification

## Purpose

Answers the daily questions "what should I do today?" and "what did I complete today?" for a chosen date, through a clean, visual interface with keyboard shortcuts for frequent actions.

## Requirements

### Requirement: Show planned tasks for a date
The system SHALL show, for a selected date, every open task that has an occurrence on exactly that date, regardless of its project's status. Open tasks are not carried over from earlier dates. The date MUST default to today's local date.

#### Scenario: Open task scheduled for today
- **WHEN** an open task has an occurrence on today's date
- **THEN** the Today view lists the task under planned tasks

#### Scenario: Tasks of archived projects are shown
- **WHEN** an open task with an occurrence on today belongs to an archived project
- **THEN** the Today view lists the task under planned tasks

#### Scenario: Earlier open tasks are not carried over
- **WHEN** an open task has an occurrence only on yesterday's date and today is selected
- **THEN** the Today view does not list the task under planned tasks

#### Scenario: Tasks without a project are shown
- **WHEN** an open task without a project has an occurrence on today's date
- **THEN** the Today view lists the task under planned tasks

#### Scenario: Default date
- **WHEN** the user opens the Today view without choosing a date
- **THEN** the view shows the current local date

### Requirement: Show tasks completed on a date
The system SHALL show, for the selected date, every task whose completion time falls on that local date, including tasks from archived projects.

#### Scenario: Task completed today
- **WHEN** a task was completed earlier today
- **THEN** the Today view lists the task under completed tasks

#### Scenario: Task completed on another day
- **WHEN** a task was completed yesterday and has no occurrence today
- **THEN** the Today view does not list the task under completed tasks when today is selected

### Requirement: Browse other days
The system SHALL let the user move the selected date to the previous or next day, and to return to today, without losing unsaved input in the task form.

#### Scenario: Show yesterday
- **WHEN** the user moves the selected date back one day
- **THEN** the view shows planned tasks and completed tasks for yesterday

### Requirement: Complete tasks from the Today view
The system SHALL allow the user to complete an open task and reopen a done task from its visible checkbox in the Today view. The checkbox MUST also be operable with the keyboard. The checkbox MUST be separate from the task title, so activating it never opens the task for editing.

#### Scenario: Complete a task from its checkbox
- **WHEN** the user checks the box of an open task
- **THEN** the task is completed and moves to the completed list

#### Scenario: Complete a task with the keyboard
- **WHEN** the checkbox of an open task has focus and the user presses Space
- **THEN** the task is completed and moves to the completed list

#### Scenario: Checkbox does not open the editor
- **WHEN** the user checks the box of "Call supplier"
- **THEN** "Call supplier" is completed and no edit dialog opens

### Requirement: Create a task from the Today view
The system SHALL provide a visible control in the Today view that opens the task creation form. The system SHALL also open the same form when the user presses "n" while no text field has focus, as a shortcut for this frequent action.

#### Scenario: Open the creation form from the control
- **WHEN** the user activates the "New task" control
- **THEN** the task creation form opens with focus in the title field

#### Scenario: Open the creation form with the shortcut
- **WHEN** no text field has focus and the user presses "n"
- **THEN** the task creation form opens with focus in the title field

### Requirement: Edit a task from the Today view
The system SHALL open an edit dialog for a task when the user activates the task's title. The title MUST be reachable and activatable with the keyboard. The edit dialog MUST show the task's current title, description, project, and Jira ticket. Saving MUST change only the fields the user changed, and cancelling MUST leave the task unchanged.

#### Scenario: Open the edit dialog from the title
- **WHEN** the user activates the title of task "Write API spec"
- **THEN** the "Edit task" dialog opens and shows the task's current title, description, project, and Jira ticket

#### Scenario: Save an edited title
- **WHEN** the user changes the title of "Write API spec" to "Write API spec v2" and saves
- **THEN** the Today view shows "Write API spec v2" and the task keeps its project and Jira ticket

#### Scenario: Keep an archived project when editing
- **WHEN** the user edits a task whose project is archived and saves without changing the project
- **THEN** the save succeeds and the task keeps the archived project

#### Scenario: Cancel an edit
- **WHEN** the user changes a field in the edit dialog and then cancels
- **THEN** the task keeps its previous values

### Requirement: Icon controls for scheduling in the Today view
The system SHALL show the Schedule control on each task as a calendar icon button with the accessible name "Schedule". The system SHALL show the Remove from day control on each open task as a minus icon button with the accessible name "Remove from day". Both controls MUST show their name as a tooltip.

#### Scenario: Schedule an open task
- **WHEN** the user activates the calendar icon button of "Write API spec"
- **THEN** the schedule dialog opens for "Write API spec"

#### Scenario: Remove a task from the day
- **WHEN** the user activates the minus icon button of "Write API spec" on 2026-12-13
- **THEN** the task's occurrence on 2026-12-13 is removed, subject to the confirmation rule for a task's last occurrence

#### Scenario: Completed tasks have no remove control
- **WHEN** "Call supplier" is completed and listed under completed tasks
- **THEN** no Remove from day control is shown for "Call supplier"
