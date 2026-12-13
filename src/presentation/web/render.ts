export interface TodayTask {
  id: string;
  title: string;
  projectName: string | null;
  jiraTicket: string | null;
  status: "open" | "done";
}

export interface RenderOptions {
  linkTickets: boolean;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// The button carries only the ticket key; the app asks the server to build the URL.
function ticketChip(ticket: string, linkTickets: boolean): string {
  const text = escapeHtml(ticket);
  return linkTickets
    ? `<button type="button" class="chip chip-ticket chip-link" data-action="open-ticket" data-ticket="${text}">${text}</button>`
    : `<span class="chip chip-ticket">${text}</span>`;
}

export function renderTaskRow(
  task: TodayTask,
  date: string,
  options: RenderOptions,
): string {
  const id = escapeHtml(task.id);
  const isDone = task.status === "done";
  const chips = [
    task.projectName
      ? `<span class="chip">${escapeHtml(task.projectName)}</span>`
      : "",
    task.jiraTicket ? ticketChip(task.jiraTicket, options.linkTickets) : "",
  ].join("");
  const removeButton = isDone ? "" : `
        <button type="button" class="ghost icon-button icon-danger-outlined" data-action="unschedule" data-task-id="${id}" data-date="${
    escapeHtml(date)
  }" aria-label="Remove from day" title="Remove from day">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M5 12h14"></path>
      </svg>
    </button>`;
  return `<li class="task${isDone ? " is-done" : ""}">
    <input type="checkbox" data-action="toggle" data-task-id="${id}" aria-label="${
    escapeHtml(task.title)
  }"${isDone ? " checked" : ""}>
    <button type="button" class="task-title" data-action="edit-task" data-task-id="${id}">${
    escapeHtml(task.title)
  }</button>
    <span class="task-meta">${chips}</span>
    <button type="button" class="ghost icon-button" data-action="schedule" data-task-id="${id}" aria-label="Schedule" title="Schedule">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2"></rect>
        <path d="M16 2v4M8 2v4M3 10h18"></path>
      </svg>
    </button>${removeButton}
  </li>`;
}

export function renderTaskList(
  tasks: TodayTask[],
  date: string,
  emptyText: string,
  options: RenderOptions,
): string {
  if (tasks.length === 0) {
    return `<li class="empty">${escapeHtml(emptyText)}</li>`;
  }
  return tasks.map((task) => renderTaskRow(task, date, options)).join("");
}
