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
The system SHALL allow the user to complete an open task and reopen a done task from its visible checkbox in the Today view. The checkbox MUST also be operable with the keyboard.

#### Scenario: Complete a task from its checkbox
- **WHEN** the user checks the box of an open task
- **THEN** the task is completed and moves to the completed list

#### Scenario: Complete a task with the keyboard
- **WHEN** the checkbox of an open task has focus and the user presses Space
- **THEN** the task is completed and moves to the completed list

### Requirement: Create a task from the Today view
The system SHALL provide a visible control in the Today view that opens the task creation form. The system SHALL also open the same form when the user presses "n" while no text field has focus, as a shortcut for this frequent action.

#### Scenario: Open the creation form from the control
- **WHEN** the user activates the "New task" control
- **THEN** the task creation form opens with focus in the title field

#### Scenario: Open the creation form with the shortcut
- **WHEN** no text field has focus and the user presses "n"
- **THEN** the task creation form opens with focus in the title field
