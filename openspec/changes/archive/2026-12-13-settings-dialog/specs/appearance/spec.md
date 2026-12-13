# Spec Delta

## MODIFIED Requirements

### Requirement: Light and dark themes
The system SHALL provide a light theme and a dark theme. On first launch it MUST follow the operating system's light or dark setting. The user MUST be able to choose Light, Dark, or System from the settings dialog, and the choice MUST persist across restarts as part of the app's saved settings. System MUST follow the operating system's light or dark setting.

#### Scenario: Follow the system theme on first launch
- **WHEN** the app starts for the first time and the operating system uses dark mode
- **THEN** the app displays the dark theme

#### Scenario: Switch theme
- **WHEN** the user opens the settings dialog and switches from light to dark
- **THEN** the app displays the dark theme immediately

#### Scenario: Choose System after a fixed theme
- **WHEN** the user has chosen dark and then chooses System in the settings dialog
- **THEN** the app follows the operating system's light or dark setting again

#### Scenario: Persist the choice
- **WHEN** the user selects the dark theme and restarts the app
- **THEN** the app starts with the dark theme
