# appearance Specification

## Purpose

Presents FLOWlog in a clean, minimal light or dark theme built on the Bürkert brand palette, with text that stays readable in both.

## Requirements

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

### Requirement: Bürkert palette in the light theme
The light theme SHALL use background `#f0f4f8`, surface `#ffffff`, body text `#222526`, secondary text `#5e6a71`, primary fill `#7090b7`, primary emphasis `#516885`, and borders `#5e6a71`. Text placed on the primary fill MUST be `#222526`. Primary `#7090b7` MUST NOT be used as text on the light background. Error indicators use `#b5626f`, warning fills use `#fff36f`, and error message text MUST be `#222526`.

#### Scenario: Primary button text contrast
- **WHEN** a primary button is displayed in the light theme
- **THEN** its label is `#222526` on a `#7090b7` fill with a contrast ratio of at least 4.5:1

#### Scenario: Pressed or hovered primary button
- **WHEN** the user hovers or presses a primary button in the light theme
- **THEN** the fill becomes `#516885` and its label is `#ffffff` with a contrast ratio of at least 4.5:1

#### Scenario: Emphasized text or link
- **WHEN** a link or emphasized text is displayed on the light background
- **THEN** its color is `#516885` with a contrast ratio of at least 4.5:1

#### Scenario: Secondary text contrast
- **WHEN** secondary text is displayed on the light background
- **THEN** its contrast ratio is at least 4.5:1

### Requirement: Bürkert palette in the dark theme
The dark theme SHALL use background `#222526`, surface `#333333`, body text `#f0f4f8`, secondary text `#b8c7db`, borders and input outlines `#b8c7db`, primary fill `#7090b7` with text `#222526`, primary emphasis text `#7090b7` on the background, error text `#c5858f`, and success text `#88b29e`.

#### Scenario: Dark body text on surface
- **WHEN** body text is displayed on the dark surface
- **THEN** it is `#f0f4f8` on `#333333` with a contrast ratio of at least 4.5:1

#### Scenario: Dark primary button text
- **WHEN** a primary button is displayed in the dark theme
- **THEN** its label is `#222526` on a `#7090b7` fill with a contrast ratio of at least 4.5:1

#### Scenario: Dark error text
- **WHEN** an error message is displayed in the dark theme
- **THEN** it is `#c5858f` on `#222526` with a contrast ratio of at least 4.5:1

### Requirement: Readable text in both themes
Body text and labels in both themes SHALL meet a contrast ratio of at least 4.5:1 against their background. Input outlines and focus indicators SHALL meet a contrast ratio of at least 3:1 against adjacent colors.

#### Scenario: Dark theme body text
- **WHEN** body text is displayed on the dark background
- **THEN** it is `#f0f4f8` on `#222526`, a contrast ratio of at least 4.5:1

#### Scenario: Dark theme input outline
- **WHEN** an input field is displayed in the dark theme
- **THEN** its `#b8c7db` outline has a contrast ratio of at least 3:1 against the `#333333` surface

#### Scenario: Light theme input outline
- **WHEN** an input field is displayed in the light theme
- **THEN** its `#5e6a71` outline has a contrast ratio of at least 3:1 against the `#ffffff` surface
