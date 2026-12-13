# local-storage Specification

## Purpose

Keeps all FLOWlog data in a single local SQLite database that is created automatically, upgraded through ordered migrations, and works offline.

## Requirements

### Requirement: Store data in the app data folder
The system SHALL store its database at `%APPDATA%\FLOWlog\flowlog.db` on Windows and create the folder and file on first launch if they do not exist.

#### Scenario: First launch
- **WHEN** the app starts and no database file exists
- **THEN** the system creates the folder and an empty database with the current schema

#### Scenario: Existing database
- **WHEN** the app starts and the database file already exists
- **THEN** the system opens it without recreating it

### Requirement: Apply migrations in order
The system SHALL apply pending migrations in ascending version order at startup and record the applied version in the database. Each migration MUST run inside a transaction, and a failed migration MUST leave the database at the previous version.

#### Scenario: Upgrade an older database
- **WHEN** the app starts with a database at version 1 and migrations 2 and 3 exist
- **THEN** the system applies migrations 2 and 3 in order and records version 3

#### Scenario: Current database
- **WHEN** the app starts with a database already at the latest version
- **THEN** no migration is applied

#### Scenario: Failed migration
- **WHEN** migration 2 fails while applying
- **THEN** the database remains at version 1 and the app reports the error without starting

### Requirement: Work offline
The system SHALL perform all reads and writes against the local database and MUST NOT require a network connection to start or to use any feature.

#### Scenario: Start without network
- **WHEN** the app starts with no network connection
- **THEN** the app starts and all features are available

### Requirement: Keep data across restarts
The system SHALL persist every successful write before reporting success to the user, so that data remains after the app is closed and reopened.

#### Scenario: Restart after creating a task
- **WHEN** the user creates a task and then closes and reopens the app
- **THEN** the task is still present
