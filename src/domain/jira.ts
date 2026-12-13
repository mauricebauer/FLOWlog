import { ValidationError } from "./errors.ts";

export type JiraKey = string & { readonly __brand: "JiraKey" };
export type JiraTicket = string & { readonly __brand: "JiraTicket" };

const JIRA_KEY_PATTERN = /^[A-Z][A-Z0-9]{1,9}$/;
const JIRA_TICKET_PATTERN = /^([A-Z][A-Z0-9]{1,9})-[0-9]+$/;

export function parseJiraKey(value: string): JiraKey {
  if (!JIRA_KEY_PATTERN.test(value)) {
    throw new ValidationError(
      "Jira key must be 2 to 10 uppercase letters or digits, starting with a letter",
    );
  }
  return value as JiraKey;
}

export function parseJiraTicket(value: string): JiraTicket {
  if (!JIRA_TICKET_PATTERN.test(value)) {
    throw new ValidationError(
      "Jira ticket must be a Jira key, a hyphen, and digits (for example CRA-123)",
    );
  }
  return value as JiraTicket;
}
