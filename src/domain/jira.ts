import { ValidationError } from "./errors.ts";

export type JiraKey = string & { readonly __brand: "JiraKey" };
export type JiraTicket = string & { readonly __brand: "JiraTicket" };
export type JiraBaseUrl = string & { readonly __brand: "JiraBaseUrl" };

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

// The ticket key is appended to the stored value, so it must end in a path, not a query.
export function parseJiraBaseUrl(value: string): JiraBaseUrl {
  const message =
    "Jira base address must be an absolute https address, for example https://acme.atlassian.net/browse/";
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new ValidationError(message);
  }
  if (
    url.protocol !== "https:" || url.username !== "" || url.password !== "" ||
    url.search !== "" || url.hash !== ""
  ) {
    throw new ValidationError(message);
  }
  const path = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  return `${url.origin}${path}` as JiraBaseUrl;
}
