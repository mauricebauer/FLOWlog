# jira-ticket-links Specification

## Purpose

Lets the user open a task's Jira ticket in the default browser from the Today view, using the Jira base address the user set in settings.

## Requirements

### Requirement: Show a ticket as a tag or button
When a Jira base address is set, the system SHALL show a task's Jira ticket as a clickable button-styled tag on the task overview. When no base address is set, the system MUST show the ticket as a read-only tag that cannot be activated. The task overview MUST NOT display the full ticket URL in either case.

#### Scenario: Ticket with a base address
- **WHEN** the Jira base address is `https://acme.atlassian.net/browse/` and a task has ticket "CRA-123"
- **THEN** the task overview shows "CRA-123" as a clickable button and does not show the URL

#### Scenario: Ticket without a base address
- **WHEN** no Jira base address is set and a task has ticket "CRA-123"
- **THEN** the task overview shows "CRA-123" as a read-only tag that cannot be clicked

#### Scenario: Task without a ticket
- **WHEN** a task has no ticket and a Jira base address is set
- **THEN** no ticket is shown for that task

### Requirement: Open the ticket in the default browser
The system SHALL open a clickable ticket button in the operating system's default browser. Activating the button MUST NOT navigate the FLOWlog window away from the app. The button MUST be reachable and activatable with the keyboard. If the browser cannot be opened, the system MUST show an error that names the ticket.

#### Scenario: Open a ticket from the Today view
- **WHEN** the user clicks the button for ticket "CRA-123" in the Today view
- **THEN** the default browser opens `https://acme.atlassian.net/browse/CRA-123` and the FLOWlog window stays on the Today view

#### Scenario: Open a ticket with the keyboard
- **WHEN** the button for ticket "CRA-123" has keyboard focus and the user presses Enter
- **THEN** the default browser opens the ticket

#### Scenario: Browser cannot be opened
- **WHEN** the user clicks the button for ticket "CRA-123" and the default browser cannot be started
- **THEN** the system shows an error that names "CRA-123"

### Requirement: Project keys are not links
The system MUST show a project's Jira key as a read-only tag, even when a Jira base address is set, because a project key does not identify a ticket.

#### Scenario: Project key with a base address
- **WHEN** the Jira base address is set and the projects list shows project "Customer Portal" with Jira key "CRA"
- **THEN** the project key is shown as a read-only tag and is not clickable
