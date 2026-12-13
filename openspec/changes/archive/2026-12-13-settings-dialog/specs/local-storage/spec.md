# Spec Delta

## ADDED Requirements

### Requirement: Refuse databases from a newer version
The system MUST NOT open a database whose schema version is higher than the latest version the app knows. The system MUST show an error that says the database was created by a newer version of FLOWlog and asks the user to update the app, and it MUST NOT change the database.

#### Scenario: Database from a newer version
- **WHEN** the app knows versions up to 3 and the database is at version 4
- **THEN** the app shows an error asking the user to update FLOWlog, does not start, and leaves the database unchanged

#### Scenario: Database from the same version
- **WHEN** the app knows versions up to 3 and the database is at version 3
- **THEN** the app starts without applying any migration
