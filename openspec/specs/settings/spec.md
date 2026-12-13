# settings Specification

## Purpose

Gives the user one place, opened from a gear icon, to view and change FLOWlog preferences, and keeps each change after the app restarts.

## Requirements

### Requirement: Open settings from the header
The system SHALL show a gear icon at the top right of the header. Activating it MUST open a settings dialog. The gear icon MUST have the accessible name "Settings". Escape and a Close action MUST close the dialog without undoing saved changes.

#### Scenario: Open the settings dialog
- **WHEN** the user activates the gear icon in the header
- **THEN** the settings dialog opens and shows the appearance choice and the Jira base address

#### Scenario: Close the settings dialog with Escape
- **WHEN** the settings dialog is open and the user presses Escape
- **THEN** the dialog closes and the previously saved values are unchanged

### Requirement: Save each change immediately
The system SHALL save each setting as soon as the user changes it, and a saved setting MUST still be in effect after the app is closed and reopened. The system MUST NOT report a change as saved until it has been stored.

#### Scenario: Setting survives a restart
- **WHEN** the user switches the appearance to dark and then closes and reopens the app
- **THEN** the app starts with the dark appearance

#### Scenario: Setting is not reported before it is stored
- **WHEN** the user changes a setting and storing it fails
- **THEN** the dialog shows an error and the setting keeps its previous value

### Requirement: Jira base address
The system SHALL allow the user to enter a Jira base address, which is the full prefix before a ticket key, such as `https://acme.atlassian.net/browse/`. The address MUST be an absolute `https` URL. The system MUST add a trailing slash when the user omits it. The user MUST be able to clear the address, which removes the setting. An address that is not an absolute `https` URL MUST be rejected and the previous value kept.

#### Scenario: Enter a Jira base address without a trailing slash
- **WHEN** the user enters `https://acme.atlassian.net/browse` as the Jira base address
- **THEN** the system stores `https://acme.atlassian.net/browse/`

#### Scenario: Clear the Jira base address
- **WHEN** the user clears the Jira base address
- **THEN** the system removes the setting and tickets are shown without links

#### Scenario: Reject a non-https address
- **WHEN** the user enters `http://acme.atlassian.net/browse/` as the Jira base address
- **THEN** the system rejects the value, shows an error, and keeps the previous address
