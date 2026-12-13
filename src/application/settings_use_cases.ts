import { type JiraBaseUrl, parseJiraBaseUrl } from "../domain/jira.ts";
import {
  parseThemeChoice,
  type Theme,
  type ThemeChoice,
} from "../domain/settings.ts";
import { parseOptional } from "../domain/validation.ts";
import type { SettingsRepository, Transactions } from "./ports.ts";

const THEME_KEY = "theme";
const JIRA_BASE_URL_KEY = "jira_base_url";

export interface Settings {
  theme: ThemeChoice;
  jiraBaseUrl: JiraBaseUrl | null;
}

export interface SettingsChanges {
  theme?: string;
  jiraBaseUrl?: string | null;
}

export interface SettingsUseCaseDeps {
  settings: SettingsRepository;
  transactions: Transactions;
}

export class SettingsUseCases {
  readonly #settings: SettingsRepository;
  readonly #transactions: Transactions;

  constructor(deps: SettingsUseCaseDeps) {
    this.#settings = deps.settings;
    this.#transactions = deps.transactions;
  }

  get(): Settings {
    return {
      theme: (this.#settings.get(THEME_KEY) as Theme | null) ?? "system",
      jiraBaseUrl: this.#settings.get(JIRA_BASE_URL_KEY) as JiraBaseUrl | null,
    };
  }

  // Every given field is validated before anything is written, so a rejected
  // change leaves all settings as they were.
  update(changes: SettingsChanges): Settings {
    const theme = changes.theme === undefined
      ? undefined
      : parseThemeChoice(changes.theme);
    const jiraInput = changes.jiraBaseUrl === undefined
      ? undefined
      : changes.jiraBaseUrl?.trim() || null;
    const jiraBaseUrl = jiraInput === undefined
      ? undefined
      : parseOptional(jiraInput, parseJiraBaseUrl);
    this.#transactions.run(() => {
      if (theme === "system") {
        this.#settings.delete(THEME_KEY);
      } else if (theme !== undefined) {
        this.#settings.set(THEME_KEY, theme);
      }
      if (jiraBaseUrl === null) {
        this.#settings.delete(JIRA_BASE_URL_KEY);
      } else if (jiraBaseUrl !== undefined) {
        this.#settings.set(JIRA_BASE_URL_KEY, jiraBaseUrl);
      }
    });
    return this.get();
  }
}
